// A read-only reader of the SQLite file format, small enough to read one table of a backup file where it lies (docs/architecture.md, Accounts, The online save). It walks the table's b-tree over the request's
// own bytes: nothing is copied but one record at a time, so reading a file of MAX_SAVE_BYTES holds no second copy of it. It reads the schema's own table (to find a table's root page and its column names),
// the pages of that one table and its overflow pages, and nothing else; it runs no SQL, loads no code and opens no file. A walk visits each page once and reads at most as many cells as the file can hold at a minimum size
// (`MIN_CELL_BYTES`, or the larger minimum a caller names for its own table), so a crafted file cannot make it build more rows than its size allows. It reads a table b-tree of a rowid table in a UTF-8 database, which is every table of
// the app's `user.db` (an INTEGER PRIMARY KEY column, stored as the rowid, would read as null: the tables read here have text keys). A file that is not what it says throws `NotReadable`, or is read as no table.
// The format: https://www.sqlite.org/fileformat2.html (the database header, b-tree pages, cell formats, payload overflow, record format).

/** A file this reader cannot make sense of: a header or page that is not what the format says, or a walk that does not end. */
export class NotReadable extends Error {}

export type Value = string | number | Uint8Array | null;

const HEADER_BYTES = 100;
/** A b-tree deeper than this is not one the file format can make with 4 GiB pages: it is a loop. */
const MAX_DEPTH = 24;
const INTERIOR_TABLE = 0x05;
const LEAF_TABLE = 0x0d;
/** The least bytes a table cell takes in a file: a 2-byte cell pointer, the payload size, the row id and a record of a header byte and one serial type. */
export const MIN_CELL_BYTES = 6;

class Pages {
  readonly bytes: Uint8Array;
  readonly view: DataView;
  readonly size: number;
  /** The bytes of a page a cell may use (the page size less the reserved region). */
  readonly usable: number;
  readonly count: number;
  /** The pages visited in one walk: a walk that needs more than the file has is in a loop. */
  visited = 0;
  /** The cells read in one walk, and the most a walk may read. */
  cells = 0;
  maxCells = 0;

  constructor(bytes: Uint8Array) {
    if (bytes.length < HEADER_BYTES) throw new NotReadable("shorter than a header");
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const size = this.view.getUint16(16);
    this.size = size === 1 ? 65536 : size;
    if (this.size < 512 || this.size > 65536 || (this.size & (this.size - 1)) !== 0) throw new NotReadable("page size");
    this.usable = this.size - this.bytes[20]!;
    if (this.usable < 480) throw new NotReadable("reserved space");
    // 1 UTF-8, 2 and 3 UTF-16: the strings are read as UTF-8 only.
    if (this.view.getUint32(56) !== 1) throw new NotReadable("text encoding");
    this.count = Math.floor(bytes.length / this.size);
    if (this.count < 1) throw new NotReadable("no pages");
  }

  /** Starts a walk: no page and no cell visited yet, and at most one cell for each `minCell` bytes of the file. */
  begin(minCell: number): void {
    this.visited = 0;
    this.cells = 0;
    this.maxCells = Math.floor(this.bytes.length / Math.max(minCell, MIN_CELL_BYTES));
  }

  cell(): void {
    this.cells += 1;
    if (this.cells > this.maxCells) throw new NotReadable("more rows than the file can hold");
  }

  /** A big-endian 16-bit or 32-bit number at `at`, or a throw for one that is not wholly in the file. */
  u16(at: number): number {
    if (at < 0 || at + 2 > this.bytes.length) throw new NotReadable("read past the end of the file");
    return this.view.getUint16(at);
  }

  u32(at: number): number {
    if (at < 0 || at + 4 > this.bytes.length) throw new NotReadable("read past the end of the file");
    return this.view.getUint32(at);
  }

  /** The offset of page `number` (counted from 1), or a throw for a page the file does not hold. */
  start(number: number): number {
    if (!Number.isInteger(number) || number < 1 || number > this.count) throw new NotReadable("page number");
    return (number - 1) * this.size;
  }

  visit(): void {
    this.visited += 1;
    if (this.visited > this.count) throw new NotReadable("a page twice");
  }
}

/** A varint at `at`: its value and its length in bytes. A 9-byte varint's last byte holds 8 bits; the value is read as a double, exact below 2^53, which every size, row id and serial type is. */
function varint(bytes: Uint8Array, at: number): [value: number, length: number] {
  let value = 0;
  for (let step = 0; step < 8; step += 1) {
    const byte = bytes[at + step];
    if (byte === undefined) throw new NotReadable("varint");
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return [value, step + 1];
  }
  const last = bytes[at + 8];
  if (last === undefined) throw new NotReadable("varint");
  return [value * 256 + last, 9];
}

/** The whole payload of a cell: the part on the page and, when it did not fit, the overflow pages' parts. */
function payloadOf(pages: Pages, cell: number, size: number): Uint8Array {
  const { bytes, usable } = pages;
  const [, sizeLength] = varint(bytes, cell);
  const [, rowLength] = varint(bytes, cell + sizeLength);
  const body = cell + sizeLength + rowLength;
  const maxLocal = usable - 35;
  if (size <= maxLocal) {
    if (body + size > bytes.length) throw new NotReadable("payload past the end of the file");
    return bytes.subarray(body, body + size);
  }
  const minLocal = Math.floor(((usable - 12) * 32) / 255) - 23;
  const spill = minLocal + ((size - minLocal) % (usable - 4));
  const local = spill <= maxLocal ? spill : minLocal;
  if (size > bytes.length) throw new NotReadable("payload larger than the file");
  if (body + local > bytes.length) throw new NotReadable("payload past the end of the file");
  const whole = new Uint8Array(size);
  whole.set(bytes.subarray(body, body + local));
  let filled = local;
  let next = pages.u32(body + local);
  while (filled < size) {
    pages.visit();
    const page = pages.start(next);
    const take = Math.min(size - filled, usable - 4);
    whole.set(bytes.subarray(page + 4, page + 4 + take), filled);
    filled += take;
    next = pages.u32(page);
  }
  return whole;
}

const SERIAL_BYTES = [0, 1, 2, 3, 4, 6, 8, 8, 0, 0] as const;
const TEXT = new TextDecoder("utf-8");

/** The bytes a serial type takes in the record's body. */
function serialLength(type: number): number {
  if (type < 10) return SERIAL_BYTES[type] ?? 0;
  if (type < 12) throw new NotReadable("serial type");
  return type % 2 === 0 ? (type - 12) / 2 : (type - 13) / 2;
}

function valueAt(record: Uint8Array, at: number, type: number): Value {
  const view = new DataView(record.buffer, record.byteOffset, record.byteLength);
  const length = serialLength(type);
  if (at + length > record.length) throw new NotReadable("record");
  switch (type) {
    case 0:
      return null;
    case 8:
      return 0;
    case 9:
      return 1;
    case 1:
      return view.getInt8(at);
    case 2:
      return view.getInt16(at);
    case 3:
      return ((view.getInt8(at) << 16) | view.getUint16(at + 1)) | 0;
    case 4:
      return view.getInt32(at);
    case 5:
      return view.getInt16(at) * 2 ** 32 + view.getUint32(at + 2);
    case 6:
      return Number(view.getBigInt64(at));
    case 7:
      return view.getFloat64(at);
    default:
      return type % 2 === 0 ? record.subarray(at, at + length) : TEXT.decode(record.subarray(at, at + length));
  }
}

/** The values of the columns at `wanted` (their positions in the table), the others never decoded. A column past the record's end reads as null: the table had it added after the row was written. */
function readRecord(record: Uint8Array, wanted: readonly number[]): Value[] {
  const [headerSize, headerLength] = varint(record, 0);
  if (headerSize > record.length) throw new NotReadable("record header");
  const types: number[] = [];
  for (let at = headerLength; at < headerSize; ) {
    const [type, length] = varint(record, at);
    types.push(type);
    at += length;
  }
  const offsets: number[] = [];
  let at = headerSize;
  for (const type of types) {
    offsets.push(at);
    at += serialLength(type);
  }
  return wanted.map((column) => {
    const type = types[column];
    return type === undefined ? null : valueAt(record, offsets[column]!, type);
  });
}

/** Calls `visit` with the payload of each row of the table b-tree at `root`, in row id order. */
function walk(pages: Pages, root: number, visit: (payload: Uint8Array) => void): void {
  const { bytes } = pages;
  const descend = (number: number, depth: number): void => {
    if (depth > MAX_DEPTH) throw new NotReadable("b-tree depth");
    pages.visit();
    const page = pages.start(number);
    const head = page + (number === 1 ? HEADER_BYTES : 0);
    const type = bytes[head];
    const cells = pages.u16(head + 3);
    if (type === INTERIOR_TABLE) {
      for (let cell = 0; cell < cells; cell += 1) {
        const pointer = pages.u16(head + 12 + cell * 2);
        if (pointer >= pages.size) throw new NotReadable("cell pointer");
        descend(pages.u32(page + pointer), depth + 1);
      }
      descend(pages.u32(head + 8), depth + 1);
    } else if (type === LEAF_TABLE) {
      for (let cell = 0; cell < cells; cell += 1) {
        const pointer = pages.u16(head + 8 + cell * 2);
        if (pointer >= pages.size) throw new NotReadable("cell pointer");
        pages.cell();
        const [size] = varint(bytes, page + pointer);
        visit(payloadOf(pages, page + pointer, size));
      }
    } else {
      throw new NotReadable("not a table b-tree page");
    }
  };
  descend(root, 0);
}

/** The names of a table's columns, in order, from its `CREATE TABLE` text (a column added later is appended by SQLite to that text). Constraints are not columns. */
export function columnNames(sql: string): string[] {
  const open = sql.indexOf("(");
  const close = sql.lastIndexOf(")");
  if (open < 0 || close < open) return [];
  const items: string[] = [];
  let depth = 0;
  let quote = "";
  let item = "";
  for (const char of sql.slice(open + 1, close)) {
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"' || char === "`") quote = char;
    else if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      items.push(item);
      item = "";
      continue;
    }
    item += char;
  }
  items.push(item);
  const names: string[] = [];
  for (const entry of items) {
    const word = /^\s*(?:`([^`]+)`|"([^"]+)"|\[([^\]]+)\]|([A-Za-z_][A-Za-z0-9_]*))/.exec(entry);
    const name = word?.[1] ?? word?.[2] ?? word?.[3] ?? word?.[4];
    if (name === undefined || (word?.[4] !== undefined && /^(constraint|primary|unique|check|foreign)$/i.test(name))) continue;
    names.push(name);
  }
  return names;
}

export interface TableFacts {
  root: number;
  columns: string[];
}

/** A database file opened for reading. */
export class Database {
  private readonly pages: Pages;

  constructor(bytes: Uint8Array) {
    this.pages = new Pages(bytes);
  }

  /** The root page and the column names of a table, or null when the file has no such table. Reads the schema's own table only. */
  table(name: string): TableFacts | null {
    this.pages.begin(MIN_CELL_BYTES);
    let found: TableFacts | null = null;
    walk(this.pages, 1, (payload) => {
      const [type, , tableName, root, sql] = readRecord(payload, [0, 1, 2, 3, 4]);
      if (found || type !== "table" || tableName !== name || typeof root !== "number" || typeof sql !== "string") return;
      found = { root, columns: columnNames(sql) };
    });
    return found;
  }

  /**
   * Calls `visit` with the values of `columns` for each row of `table`, in row id order. A column the table does not have reads as null (a save from before the column was added). Returns false, and visits nothing,
   * when the file has no such table. `minRowBytes` is the least a row of this table takes in a file; the walk throws `NotReadable` when the file holds more rows than its size allows at that size.
   */
  read(table: string, columns: readonly string[], visit: (values: Value[]) => void, minRowBytes: number = MIN_CELL_BYTES): boolean {
    const facts = this.table(table);
    if (!facts) return false;
    const wanted = columns.map((column) => facts.columns.indexOf(column));
    const present = wanted.filter((at) => at >= 0);
    this.pages.begin(minRowBytes);
    walk(this.pages, facts.root, (payload) => {
      const read = readRecord(payload, present);
      let next = 0;
      visit(wanted.map((at) => (at < 0 ? null : (read[next++] ?? null))));
    });
    return true;
  }
}
