//
//  MediaSourceModule.swift
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 4/10/25.
//

import Foundation
import VideoToolbox
import CoreMedia

struct VideoConfig: Codable{
  var codec : String
  var codedWidth : Int
  var codedHeight : Int
  var frameRate : Int
  var description : String
}

struct AudioConfig: Codable{
  var sampleRate : Int
  var numberOfChannels : Int
  var codec : String
  var description : String
}

struct StreamConfig : Codable{
  var type : String
  var videoConfig : VideoConfig
  var audioConfig : AudioConfig
}


@objcMembers
class CodecSwift: NSObject {
  private let url = URL(string: "wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834")
  private var socketSession : URLSession?
  private var socketTask : URLSessionWebSocketTask?
  private var videoDecoder : VTDecompressionSession?
  private var formatDesc: CMFormatDescription?
  private var sampleBuffer : CMSampleBuffer?
  private var blockBuffer : CMBlockBuffer?
  override init() {
    self.socketSession = nil
    self.socketTask = nil
    self.videoDecoder = nil
    super.init()
  }
  
  func startWebSocket() {
    self.socketSession = URLSession(configuration: .default)
    self.socketTask = socketSession?.webSocketTask(with: url!)
    readMessage()
  }
  
  func stopWebSocket() {
    socketTask?.cancel(with: .goingAway, reason: nil)
  }
  
  func readMessage() {
    socketTask?.resume();
    socketTask?.receive { result in
      switch result {
        case .failure(let error): print("fail : \(error)")
        case .success(let message):
            switch message {
              case .data(let data):
                self.decodeFrame(data)
              case .string(let config):
                self.setupDecoder(config)
              @unknown default:
                break
            }
        self.readMessage()
      }
    }
  }
  
  func decodeFrame(_ data: Data) {
    let uint32value: UInt32 = data.prefix(4).withUnsafeBytes {
        $0.load(as: UInt32.self)
    }
    
    let timeStamp = CMTime(value: CMTimeValue(UInt32(bigEndian: uint32value)), timescale: 1000);
    let frameType : UInt8 = data[4]
    let framedata = Data(data.suffix(from: 5))
    if(frameType != 2) {
      var blockBuffer: CMBlockBuffer?
      let status = CMBlockBufferCreateWithMemoryBlock(
        allocator: kCFAllocatorDefault,
        memoryBlock: UnsafeMutableRawPointer(mutating: (framedata as NSData).bytes),
        blockLength: framedata.count,
        blockAllocator: kCFAllocatorNull,
        customBlockSource: nil,
        offsetToData: 0,
        dataLength: framedata.count,
        flags: 0,
        blockBufferOut: &blockBuffer
      )
      
      guard status == noErr else {
        return
      }
      
      var sampleBuffer : CMSampleBuffer?
      let size = [framedata.count]
      let sampleStatus = CMSampleBufferCreateReady(
        allocator: kCFAllocatorDefault,
        dataBuffer: blockBuffer,
        formatDescription: formatDesc!,
        sampleCount: 1,
        sampleTimingEntryCount: 0,
        sampleTimingArray: nil,
        sampleSizeEntryCount: 1,
        sampleSizeArray: size,
        sampleBufferOut: &sampleBuffer)
        guard sampleStatus == noErr else {
          return
        }
      
        let decodeFlags: VTDecodeFrameFlags = [ ._EnableAsynchronousDecompression ]
        var flag = VTDecodeInfoFlags()
     
        let decodeStatus = VTDecompressionSessionDecodeFrame(
          videoDecoder!,
          sampleBuffer: sampleBuffer!,
          flags: decodeFlags,
          frameRefcon: nil,
          infoFlagsOut: &flag)
      guard decodeStatus == noErr else {
        return
      }
      
    }
    
  }
 
  func setupDecoder(_ config : String) {
    let streamconfig = getStreamConfig(config: config)
    let video_description = streamconfig?.videoConfig.description
    
    let avccData = Data(base64Encoded: video_description!)
    
    formatDesc = createFormatDescription(avccData!)

    
    let outputCallback: VTDecompressionOutputCallback = { (
        decompressionOutputRefCon,
        sourceFrameRefCon,
        status,
        infoFlags,
        imageBuffer,
        presentationTimeStamp,
        presentationDuration
    ) in
        guard status == noErr else {
            return
        }
      
    }
    var callbackRecord = VTDecompressionOutputCallbackRecord(
        decompressionOutputCallback: outputCallback,
        decompressionOutputRefCon: UnsafeMutableRawPointer(Unmanaged.passUnretained(self).toOpaque())
    )
    let status = VTDecompressionSessionCreate(
      allocator: kCFAllocatorDefault,
      formatDescription: formatDesc!,
      decoderSpecification: nil,
      imageBufferAttributes: nil,
      outputCallback: &callbackRecord,
      decompressionSessionOut: &videoDecoder
    )
   
    guard status == noErr else {
      print("error")
      return
    }
  }
  
  
  func getStreamConfig(config : String) -> StreamConfig? {
    let data = Data(config.utf8);
    do {
      let configdata = try JSONDecoder().decode(StreamConfig.self, from: data)
      return configdata
    } catch {
      return nil
    }
  }
  
  func createFormatDescription(_ avcCData: Data) -> CMVideoFormatDescription? {
      let avcCNSData = avcCData as CFData
      
      let extensions: CFDictionary = [
          kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms as String: [
              "avcC": avcCNSData
          ]
      ] as CFDictionary
     
      var formatDesc: CMVideoFormatDescription?
      
      let status = CMVideoFormatDescriptionCreate(
          allocator: kCFAllocatorDefault,
          codecType: kCMVideoCodecType_H264,
          width: 1280,
          height: 720,
          extensions: extensions,
          formatDescriptionOut: &formatDesc
      )
    
      guard status == noErr else {
        print("error")
        return nil
      }
    
      return formatDesc!
  }
}
