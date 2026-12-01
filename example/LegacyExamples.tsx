import {
  Modal,
  ScrollView,
  SafeAreaView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import * as Burnt from "burnt";
import { useState } from "react";
import { StatusBar } from "expo-status-bar";


export default function LegacyExamples({onExit}:{onExit:()=>void}) {
  const [modal, setModal] = useState(false);

  const content = (
    <>

      <Text
        style={[styles.text, styles.purple]}
        onPress={async () => {
          const confirmed = await Burnt.confirm({
            title: "Delete comment",
            message: "Are you sure? This cannot be undone.",
            confirmText: "Delete",
            cancelText: "Cancel",
            destructive: true,
          });
          Burnt.toast({ id: "legacy-" + Date.now(), title: confirmed ? "Deleted" : "Cancelled" });
        }}
      >
        Confirm Dialog
      </Text>
      <Text
        style={[styles.text, styles.purple]}
        onPress={async () => {
          const reason = await Burnt.prompt({
            title: "Reject task",
            message: "Tell us why the task is rejected",
            placeholder: "Reason...",
            multiline: true,
            required: true,
            maxLength: 500,
            confirmText: "Save",
          });
          Burnt.toast({ id: "legacy-" + Date.now(), title: reason === null ? "Cancelled" : "Saved" });
        }}
      >
        Prompt Dialog
      </Text>
      <Text
        style={[styles.text, styles.purple]}
        onPress={async () => {
          // Fire a second dialog while the first is still on screen.
          // Only one dialog is visible at a time, so the second one queues
          // and opens on top as soon as the first is dismissed.
          const first = Burnt.confirm({
            title: "First dialog",
            message: "A second dialog is opened while this one is active.",
            confirmText: "Next",
          });
          const second = Burnt.confirm({
            title: "Second dialog",
            message: "I was opened on top of the first one.",
            confirmText: "Done",
          });
          const [a, b] = await Promise.all([first, second]);
          Burnt.toast({ id: "legacy-" + Date.now(),
            title: `First: ${a ? "confirmed" : "dismissed"} · Second: ${
              b ? "confirmed" : "dismissed"
            }`,
          });
        }}
      >
        Dialog Over Dialog
      </Text>
      <Text
        style={[styles.text, styles.red]}
        onPress={async () => {
          Burnt.alert({
            title: "Download canceled.",
            message: "Please try again.",
            preset: "error",
          });
        }}
      >
        Error Alert
      </Text>
      <Text
        style={[styles.text, styles.orange]}
        onPress={async () => {
          Burnt.alert({
            title: "Download completed.",
            message: "Check your history.",
            preset: "done",
          });
        }}
      >
        Success Alert
      </Text>

      <Text
        style={[styles.text, styles.yellow]}
        onPress={async () => {
          Burnt.alert({
            title: "Downloading...",
            message: "",
            preset: "spinner",
            duration: 30,
          });
          await new Promise((resolve) => setTimeout(resolve, 3000));
          await Burnt.dismissAllAlerts();
          Burnt.alert({
            title: "Download completed.",
            message: "Check your history.",
            preset: "done",
          });
        }}
      >
        Loading Alert
      </Text>

      <Text
        style={[styles.text, styles.yellow]}
        onPress={async () => {
          Burnt.alert({
            title: "Verified account",
            preset: "custom",
            icon: {
              ios: {
                name: "checkmark.seal",
                color: "#1D9BF0",
              },
              web: <WebIcon />,
            },
          });
        }}
      >
        Custom Icon Alert
      </Text>


      <Text
        style={[styles.text, styles.green]}
        onPress={async () => {
          Burnt.toast({ id: "legacy-" + Date.now(),
            title: "Payment failed.",
            message: "Please try again.",
            preset: "error",
          });
        }}
      >
        Error Toast
      </Text>


      <Text
        style={[styles.text, styles.blue]}
        onPress={async () => {
          Burnt.toast({ id: "legacy-" + Date.now(),
            title: "Payment processed.",
            message: "Please see your orders.",
            preset: "done",
          });
        }}
      >
        Success Toast
      </Text>
      <Text
        style={[styles.text, styles.blue]}
        onPress={async () => {
          Burnt.toast({ id: "legacy-" + Date.now(),
            title: "This toast has more text, without an icon or a message.",
            preset: "none",
          });
        }}
      >
        Without Icon Toast
      </Text>
      <Text
        style={[styles.text, styles.blue]}
        onPress={async () => {
          Burnt.toast({ id: "legacy-" + Date.now(),
            title: "This toast has more text, and it also has a custom icon.",
            preset: "custom",
            icon: {
              ios: {
                name: "circle",
                color: "#F7A51D",
              },
              web: <WebIcon />,
            },
            duration: Infinity,
          });
        }}
      >
        Custom Icon Toast
      </Text>
    </>
  );

  return (
    <>
      <SafeAreaView style={{flex:1}}><ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.text, styles.purple]} onPress={onExit}>Back to examples</Text>
        <StatusBar style='dark' />
        {content}
        <Text
          style={[styles.text, styles.purple]}
          onPress={async () => {
            setModal(true);
          }}
        >
          Open Modal
        </Text>
        <Modal
          presentationStyle='formSheet'
          onRequestClose={() => setModal(false)}
          visible={modal}
          animationType='slide'
        >
          <SafeAreaView style={{flex:1}}><ScrollView contentContainerStyle={styles.container}>{content}<Text style={[styles.text,styles.purple]} onPress={()=>setModal(false)}>Close Modal</Text></ScrollView></SafeAreaView>
        </Modal>
      </ScrollView></SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  green: {
    backgroundColor: "#DCFCE7",
    color: "#16A34A",
  },
  red: {
    backgroundColor: "#FEE2E2",
    color: "#DC2626",
  },
  purple: {
    backgroundColor: "#F3E8FF",
    color: "#7E22CE",
  },
  text: {
    // height: 30,
    paddingHorizontal: 16,
    borderRadius: 6,
    paddingVertical: 8,
    overflow: "hidden",
    fontSize: 18,
    width: 200,
    textAlign: "center",
    marginVertical: 8,
  },
  orange: { backgroundColor: "#FFEDD5", color: "#EA580C" },
  yellow: { backgroundColor: "#FEF9C3", color: "#A16207" },
  blue: { backgroundColor: "#DBEAFE", color: "#2563EB" },
});

const WebIcon = () => {
  if (Platform.OS !== "web") return null;

  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      width='24'
      height='24'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <path d='m14 12-8.5 8.5a2.12 2.12 0 1 1-3-3L11 9'></path>
      <path d='M15 13 9 7l4-4 6 6h3a8 8 0 0 1-7 7z'></path>
    </svg>
  );
};
