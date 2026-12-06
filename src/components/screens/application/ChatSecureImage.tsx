import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { downloadChatFile } from "@/modules/communication/services/chatService";
import { ChatImageBubble } from "./ChatImageBubble";
import { chatStyles } from "./ChatTab.styles";

interface ChatSecureImageProps {
  /** The file's address on the server; it is only given to the two people in the conversation. */
  url: string;
  fileName?: string;
  /** Called with the downloaded copy when the picture is tapped. */
  onPress: (localUri: string) => void;
}

/**
 * A picture in the conversation. Chat files are private, so the picture is downloaded with your own sign-in and then
 * shown from the phone's temporary cache, instead of being loaded from an open link.
 */
export function ChatSecureImage({ url, fileName, onPress }: ChatSecureImageProps) {
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setFailed(false);
    downloadChatFile(url, fileName)
      .then((path) => active && setLocalUri(path))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [url, fileName]);

  useEffect(() => load(), [load]);

  if (localUri) {
    return <ChatImageBubble uri={localUri} fileName={fileName} onPress={() => onPress(localUri)} />;
  }
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!failed}
      onPress={() => void load()}
      style={chatStyles.chatImageFallback}
      accessibilityRole="button"
      accessibilityLabel={failed ? `Retry loading ${fileName || "image"}` : "Loading image"}
    >
      {failed ? <Ionicons name="refresh-outline" size={24} color="#94A3B8" /> : <ActivityIndicator size="small" color="#0A2346" />}
      <View>
        <Text style={chatStyles.chatImageFallbackText}>{failed ? "Could not load. Tap to retry." : fileName || "Image"}</Text>
      </View>
    </TouchableOpacity>
  );
}
