import React, { useState } from "react";
import { Button, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native"
import NativeMediaSource from "../specs/NativeMediaSource";
import VideoNativeComponent from "../specs/VideoViewNativeComponent.ts";

import { Icon } from 'react-native-elements'
const DATA = [
  {
    id: 'bd7acbea-c1b1-46c2-aed5-3ad53abb28ba',
    title: "Ermis Player",
  },
];

type ItemProps = {title: string};


function ErmisPlayerUI() { 
    const [text, setText] = useState('');


    

    const Item = ({title}: ItemProps) => (
        <View style={styles.item}>
            <Text style={styles.titleText}>
                {title}
            </Text>
        </View>
    );
    
    return (
      <View style={styles.container}>
          <FlatList
            data={DATA}
            renderItem={({item}) => <Item title={item.title} />}
            keyExtractor={item => item.id}
            style={{width: '100%', marginTop: 50}}
          />   
          
          <VideoNativeComponent sourceURL ={text != '' ? text : ""} style={styles.video} /> 
          <Button title="play" onPress={() => NativeMediaSource.startWebSocket()}/>
                <Button title="stop" onPress={() => NativeMediaSource.stopWebSocket()}/>
                  <TextInput
                  style={styles.input}
                  placeholder="Enter StreamId here"
                  onChangeText={newText => setText(newText)}
                  value={text}
                />
      </View> 
    )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    width: '100%',
    height: 300,
    backgroundColor: 'black',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  controls: {
    position: 'absolute',
    left: 0,
    bottom:0, 
    right:0,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    padding: 0,
  },
  button: {
    padding: 10,
    backgroundColor: '#ffffffaa',
    opacity:1,
    borderRadius: 5,
    marginBottom: 100,
  },
  buttonText: {
    fontWeight: 'bold',
    color: '#000',
  },
  slider: {
    position: 'absolute',
    width: '30%',
    bottom:0,
    left:40,
  },
  sliders: {
    position: 'absolute',
    width: '20%',
    bottom:0,
    left:40,
  },
  baseText: {
    fontFamily: 'Cochin',
  },
  titleText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  item: {
    backgroundColor: '#fffdffff',
    padding: 20,
    marginVertical: 8,
    marginHorizontal: 16,
    justifyContent: 'center', alignItems: 'center'
  },
  input: {
    height: 40,
    borderColor: 'gray',
    borderWidth: 1,
    width: '80%',
    alignSelf:'center',
    paddingLeft:15,
    paddingRight:15
  },
});


export default ErmisPlayerUI;