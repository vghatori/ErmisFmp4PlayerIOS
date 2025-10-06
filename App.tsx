/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {
  Button,
  SafeAreaView,
  StyleSheet,
  Text,
} from 'react-native';
import { NativeModules } from 'react-native';
import NativeMediaSource from './specs/NativeMediaSource';
import ErmisPlayerUI from './components/ErmisPlayer';
//import ErmisPlayerUI from './components/ErmisPlayer';

function App(): React.JSX.Element {
  
  //const data = NativeModules.Codec.startWebSocket('wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834');
  return (
    <SafeAreaView style={styles.container}>
      <ErmisPlayerUI />
          {/* <Text>hi</Text>
          <Button title='play' onPress={() => NativeMediaSource.startWebSocket()}/>
          <Button title='stop' onPress={() => NativeMediaSource.stopWebSocket()}/> */}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
});

export default App;
