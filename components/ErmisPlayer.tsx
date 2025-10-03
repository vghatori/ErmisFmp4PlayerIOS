import { useState } from "react";
import { Button, FlatList, StyleSheet, Text, View } from "react-native"
import NativeMediaSource from "../specs/NativeMediaSource";
import VideoNativeComponent from "../specs/VideoNativeComponent";
const DATA = [
  {
    id: 'bd7acbea-c1b1-46c2-aed5-3ad53abb28ba',
    title: "Ermis Player",
  },
];

type ItemProps = {title: string};


function ErmisPlayerUI() { 
    const [playerId, setPlayerId] = useState("");
    const [state, setState] = useState(false);
    const onPlay = () => {        
      NativeMediaSource.startWebSocket();  
    }

    const onStop = () => {
      NativeMediaSource.stopWebSocket();
    }

    const Item = ({title}: ItemProps) => (
        <View style={styles.item}>
            <Text style={styles.titleText}>
                {title}
            </Text>
        </View>
    );

    
    return (
        <View style={{ display:"flex", justifyContent: 'center', alignItems: 'center', width: '100%' ,height: '100%'}}>
          <FlatList
            data={DATA}
            renderItem={({item}) => <Item title={item.title} />}
            keyExtractor={item => item.id}
            style={{width: '100%', marginTop: 50}}
          />      
          <VideoNativeComponent state={state} playerId ={playerId} style={{width:"90%",height:"80%"}}/> 
          <Button title="Play Stream" onPress={onPlay}/>
          <Button title="Stop Stream" onPress={onStop}/>
        </View>
    )
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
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