import React, { useEffect, useState } from "react";
import { Button, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native"
import NativeMediaSource from "../specs/NativeMediaSource";
import VideoNativeComponent from "../com/VideoNativeComponent";
import Slider from "@react-native-community/slider";
import { useWindowDimensions } from 'react-native';
import { Icon } from 'react-native-elements'
const DATA = [
  {
    id: 'bd7acbea-c1b1-46c2-aed5-3ad53abb28ba',
    title: "Ermis Player",
  },
];

type ItemProps = {title: string};


function ErmisPlayerUI() { 
    const [state, setState] = useState(true);
    // const [duration, setDuration] = useState(60);
    // const [position, setPosition] = useState(30);
    //const {width, height} = useWindowDimensions();
    //const [isLandScape, setIsLandScape] = useState(false);
    // useEffect(() => {
    //   if(width > height) setIsLandScape(true);
    //   else setIsLandScape(false);
    // },[width,height])

    const onPlayBack = () => {    
        
      if(state === true) {
        NativeMediaSource.startWebSocket();  
      } else {
        NativeMediaSource.stopWebSocket();
      } 
      setState(!state); 
    }

    const Item = ({title}: ItemProps) => (
        <View style={styles.item}>
            <Text style={styles.titleText}>
                {title}
            </Text>
        </View>
    );
  const handleSeek = (value : any) => {
    console.log(value);
  }
    
    return (
      <View style={styles.container}>
          <FlatList
            data={DATA}
            renderItem={({item}) => <Item title={item.title} />}
            keyExtractor={item => item.id}
            style={{width: '100%', marginTop: 50}}
          />      
          <VideoNativeComponent style={styles.video} /> 


        
          <View style={styles.controls}>
           
          <TouchableOpacity onPress={onPlayBack} style={styles.button}>
            {state ? (<Icon
              name='play'
              type='ionicon'
              color='#517fa4'
            />) : (<Icon
              name='pause'
              type='ionicon'
              color='#517fa4'
            />)}
          </TouchableOpacity>
          </View> 
        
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
});


export default ErmisPlayerUI;