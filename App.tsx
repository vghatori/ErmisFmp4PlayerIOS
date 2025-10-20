/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {
  SafeAreaView,
  StyleSheet,
  TextInput,
} from 'react-native';
import ErmisPlayerUI from './components/ErmisPlayer';
import { Button, Input } from 'react-native-elements';
import NativeMediaSource from './specs/NativeMediaSource';


function App(): React.JSX.Element {
  
  //const data = NativeModules.Codec.startWebSocket('wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834');
  return (
    <SafeAreaView style={styles.container}>
      <ErmisPlayerUI />   
      
      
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
