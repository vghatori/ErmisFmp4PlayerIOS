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
} from 'react-native';
import ErmisPlayerUI from './components/ErmisPlayer';


function App(): React.JSX.Element {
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
