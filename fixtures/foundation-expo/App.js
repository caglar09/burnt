import React, { useState } from 'react';
import { Button, Modal, Platform, SafeAreaView, ScrollView, Text, TextInput, View } from 'react-native';
import * as Burnt from 'burnt';
import { requireOptionalNativeModule } from 'expo-modules-core';

export default function App() {
  const [modal, setModal] = useState(false);
  const [nested, setNested] = useState(false);
  const [taps, setTaps] = useState(0);
  const [result, setResult] = useState('Not run');
  const [focused, setFocused] = useState(false);
  const probe = Platform.OS === 'android' ? requireOptionalNativeModule('BurntBannerProbe') : null;
  const run = async (fn) => {
    try { setResult(JSON.stringify(await fn()) ?? 'Invoked'); }
    catch (e) { setResult(e.code ?? e.message); }
  };
  const panel = (label) => <View style={{padding: 12, gap: 8}}>
    <Text>{label} | taps: {taps} | IME focus: {String(focused)}</Text>
    <TextInput placeholder="Focus before showing banner" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{borderWidth:1,padding:10}} />
    <Button title="Outside banner tap" onPress={() => setTaps(n => n + 1)} />
    <Button title="Legacy toast" onPress={() => run(() => Burnt.toast({title:'Legacy toast'}))} />
    <Button title="Legacy alert" onPress={() => run(() => Burnt.alert({title:'Legacy alert'}))} />
    <Button title="Dismiss legacy alerts" onPress={() => run(() => Burnt.dismissAllAlerts())} />
    <Button title="Confirm" onPress={() => run(() => Burnt.confirm({title:'Confirm fixture?'}))} />
    <Button title="Prompt" onPress={() => run(() => Burnt.prompt({title:'Prompt fixture', required:true}))} />
    <Button title="Dismiss dialogs" onPress={() => run(() => Burnt.dismissAllDialogs())} />
    {probe && <Button title="Android banner probe (8s)" onPress={() => run(() => probe.showAsync())} />}
    {probe && <Button title="Dismiss probe" onPress={() => run(() => probe.dismissAsync())} />}
    <Text selectable>Result: {result}</Text>
  </View>;
  return <SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
    {panel('Activity/root')}
    <Button title="Open RN Modal" onPress={() => setModal(true)} />
    <Modal visible={modal} onRequestClose={() => setModal(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
      {panel('RN Modal')}
      <Button title="Open nested modal" onPress={() => setNested(true)} />
      <Button title="Close modal" onPress={() => setModal(false)} />
      <Modal visible={nested} onRequestClose={() => setNested(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
        {panel('Nested Modal')}
        <Button title="Close nested modal" onPress={() => setNested(false)} />
      </ScrollView></SafeAreaView></Modal>
    </ScrollView></SafeAreaView></Modal>
  </ScrollView></SafeAreaView>;
}
