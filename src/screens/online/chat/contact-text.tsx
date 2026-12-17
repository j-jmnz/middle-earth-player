// A line of body text with the owner's contact address as a link (docs/online-chat-duties.md, What the owner must do): a tap opens the mail app, so a banned player can write for a review without copying the address.
import { Linking } from "react-native";

import { CONTACT_ADDRESS } from "../../account/contact";
import { BodyText } from "../../kit/chrome";
import { Text } from "../../../ui/text";

function write(): void {
  void Linking.openURL(`mailto:${CONTACT_ADDRESS}`);
}

export function ContactText({ children, testID, className }: { children: string; testID?: string; className?: string }) {
  const at = children.indexOf(CONTACT_ADDRESS);
  if (at < 0) return <BodyText {...(testID ? { testID } : {})} {...(className ? { className } : {})}>{children}</BodyText>;
  return (
    <Text testID={testID} className={`text-body text-bone ${className ?? ""}`}>
      {children.slice(0, at)}
      <Text accessibilityRole="link" testID={testID ? `${testID}-contact` : undefined} className="text-body text-accent underline" onPress={write}>
        {CONTACT_ADDRESS}
      </Text>
      {children.slice(at + CONTACT_ADDRESS.length)}
    </Text>
  );
}
