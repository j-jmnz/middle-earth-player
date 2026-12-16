import journal from "./meta/_journal.json";
import m0000 from "./0000_user.sql";
import m0001 from "./0001_booklets.sql";
import m0002 from "./0002_archived_saves.sql";
import m0003 from "./0003_save_updated_at.sql";
import m0004 from "./0004_standalone_games.sql";
import m0005 from "./0005_deck_updated_at.sql";
import m0006 from "./0006_table_settings.sql";
import m0007 from "./0007_runs.sql";
import m0008 from "./0008_run_active_ms.sql";
import m0009 from "./0009_deck_position.sql";
import m0010 from "./0010_checkpoint.sql";
import m0011 from "./0011_deck_side.sql";
import m0012 from "./0012_deck_favourite.sql";
import m0013 from "./0013_run_facts.sql";
import m0014 from "./0014_feats.sql";
import m0015 from "./0015_run_reports.sql";
import m0016 from "./0016_run_report_key.sql";
import m0017 from "./0017_run_report_marks.sql";
import m0018 from "./0018_online_games.sql";
import m0019 from "./0019_online_prepared.sql";
import m0020 from "./0020_online_since.sql";
import m0021 from "./0021_online_thanked.sql";

export default {
  journal,
  migrations: {
    m0000,
    m0001,
    m0002,
    m0003,
    m0004,
    m0005,
    m0006,
    m0007,
    m0008,
    m0009,
    m0010,
    m0011,
    m0012,
    m0013,
    m0014,
    m0015,
    m0016,
    m0017,
    m0018,
    m0019,
    m0020,
    m0021,
  },
};
