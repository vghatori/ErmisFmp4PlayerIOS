//
//  MediaSourceModule.swift
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 4/10/25.
//

import Foundation
import VideoToolbox
import AVFoundation
import AudioToolbox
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
  private static var url : URL?
  private var socketSession : URLSession?
  private var socketTask : URLSessionWebSocketTask?
  private var videoDecoder : VTDecompressionSession?
  private var videoFormatDesc: CMFormatDescription?
  private var audioFormatDesc : CMFormatDescription?
  private var sampleBuffer : CMSampleBuffer?
  private var blockBuffer : CMBlockBuffer?
  private static var videodisplayer : AVSampleBufferDisplayLayer?
  private static var synchro = AVSampleBufferRenderSynchronizer()
  private static var lastEnqueuedAudioPTS: CMTime = .invalid
  private static var audioplayer = AVSampleBufferAudioRenderer()

  override init() {
    self.socketSession = nil
    self.socketTask = nil
    self.videoDecoder = nil
    let audioSession = AVAudioSession.sharedInstance()
    try? audioSession.setCategory(.playback, mode: .default, options: [])
    try? audioSession.setActive(true, options: [])
    CodecSwift.synchro.addRenderer(CodecSwift.audioplayer)
    
    print("Audio session activated successfully")
    super.init()
  }
  
  static func attachId(Id : String) {
//    self.url = URL(string: "wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/\(Id)")
    self.url = URL(string: "wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834")
    
  }
  
  static func attachPlayer(videoplayer : AVSampleBufferDisplayLayer) {
    self.videodisplayer = videoplayer
   //synchro.addRenderer(videodisplayer!)
    
  }
  
  func startWebSocket() {
    self.socketSession = URLSession(configuration: .default)
    self.socketTask = socketSession?.webSocketTask(with: CodecSwift.url!)
    readMessage()
  }

  func stopWebSocket() {
    socketTask?.cancel(with: .goingAway, reason: nil)
  }
  
  
  private func readMessage() {
    socketTask?.resume();
    socketTask?.receive { result in
      switch result {
        case .failure(let error): print("fail : \(error)")
        case .success(let message):
            switch message {
              case .data(let data):
                guard !data.isEmpty else {
                  return
                }
                self.decodeFrame(data)
              case .string(let config):
                guard !config.isEmpty else {
                  return
                }
                 self.setupConfigFormat(config)
              @unknown default:
                break
            }
        self.readMessage()
      }
    }
  }

  private func decodeFrame(_ data: Data) {
    let uint32value: UInt32 = data.prefix(4).withUnsafeBytes {
        $0.load(as: UInt32.self)
    }
    var timeStamp = CMTime(value: CMTimeValue(UInt32(bigEndian: uint32value)), timescale: 60000);
    let frameType : UInt8 = data[4]
    let framedata = Data(data.suffix(from: 5))
    if(frameType != 2) {
      var blockBuffer: CMBlockBuffer?
      let status = CMBlockBufferCreateWithMemoryBlock(
        allocator: kCFAllocatorDefault,
        memoryBlock: nil,
        blockLength: framedata.count,
        blockAllocator: kCFAllocatorDefault,
        customBlockSource: nil,
        offsetToData: 0,
        dataLength: framedata.count,
        flags: 0,
        blockBufferOut: &blockBuffer
      )
      
      guard status == noErr else {
        return
      }
      
      let copystatus = framedata.withUnsafeBytes { ptr in
          CMBlockBufferReplaceDataBytes(
              with: ptr.baseAddress!,
              blockBuffer: blockBuffer!,
              offsetIntoDestination: 0,
              dataLength: framedata.count
          )
      }
      
      guard copystatus == noErr else {
        return
      }
      var timing = CMSampleTimingInfo(
          duration: CMTime(value: 1, timescale: 60),
          presentationTimeStamp: timeStamp,
          decodeTimeStamp: CMTime.invalid
      )
      
      var sampleBuffer : CMSampleBuffer?
      let size = [framedata.count]
      
      let sampleStatus = CMSampleBufferCreateReady(
        allocator: kCFAllocatorDefault,
        dataBuffer: blockBuffer,
        formatDescription: videoFormatDesc!,
        sampleCount: 1,
        sampleTimingEntryCount: 1,
        sampleTimingArray: &timing,
        sampleSizeEntryCount: 1,
        sampleSizeArray: size,
        sampleBufferOut: &sampleBuffer)
        guard sampleStatus == noErr else {
          return
        }
      print(sampleBuffer!)
      if CodecSwift.videodisplayer!.isReadyForMoreMediaData {
        if #available(iOS 17.0, *) {
          CodecSwift.videodisplayer!.sampleBufferRenderer.enqueue(sampleBuffer!)
        } else {
          CodecSwift.videodisplayer!.enqueue(sampleBuffer!)
        }
      }else {
        print("error")
      }
        
    } else if(frameType == 2){
      var blockBuffer: CMBlockBuffer?
      let status = CMBlockBufferCreateWithMemoryBlock(
        allocator: kCFAllocatorDefault,
        memoryBlock: nil,
        blockLength: framedata.count,
        blockAllocator: kCFAllocatorDefault,
        customBlockSource: nil,
        offsetToData: 0,
        dataLength: framedata.count,
        flags: 0,
        blockBufferOut: &blockBuffer
      )
      
      guard status == noErr else {
        return
      }
      
      let copystatus = framedata.withUnsafeBytes { ptr in
          CMBlockBufferReplaceDataBytes(
              with: ptr.baseAddress!,
              blockBuffer: blockBuffer!,
              offsetIntoDestination: 0,
              dataLength: framedata.count
          )
      }
      guard copystatus == noErr else {
        return
      }
      timeStamp = CMTimeConvertScale(timeStamp, timescale: 48000, method: .roundTowardZero)
      
      var sampleBuffer : CMSampleBuffer?
      
      var packetDesc = AudioStreamPacketDescription(
          mStartOffset: 0,
          mVariableFramesInPacket: 0,            // AAC-LC: 1024 frames/packet
          mDataByteSize: UInt32(framedata.count)    // kích thước dữ liệu packet
      )
      let sampleStatus = CMAudioSampleBufferCreateReadyWithPacketDescriptions(
        allocator: kCFAllocatorDefault,
        dataBuffer: blockBuffer!,
        formatDescription: audioFormatDesc!,
        sampleCount: 1,
        presentationTimeStamp: timeStamp,
        packetDescriptions: &packetDesc,
        sampleBufferOut: &sampleBuffer
      )
     
        guard sampleStatus == noErr else {
          return
        }
    
      
    enqueueAudio(sampleBuffer!)
     
    }
    
  }
  
  private func setupConfigFormat(_ config : String) {
    let streamconfig = getStreamConfig(config: config)
    guard streamconfig != nil else {
      return
    }
    let video_description = streamconfig?.videoConfig.description
    let audio_description = streamconfig?.audioConfig.description
    
   
    let accData = Data(base64Encoded: audio_description!)
    let avccData = Data(base64Encoded: video_description!)
    audioFormatDesc = createAudioFormatDescription(accData!, streamconfig?.audioConfig);
    videoFormatDesc = createVideoFormatDescription(avccData!)
  }
  
  private func getStreamConfig(config : String) -> StreamConfig? {
    let data = Data(config.utf8);
    do {
      let configdata = try JSONDecoder().decode(StreamConfig.self, from: data)
      return configdata
    } catch {
      return nil
    }
  }
  
  private func createVideoFormatDescription(_ avcCData: Data) -> CMVideoFormatDescription? {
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
  
  private func createAudioFormatDescription(_ aaCData: Data, _ audio_config : AudioConfig?) -> CMAudioFormatDescription? {
    let aacCNSData = aaCData as CFData
    
    let extensions: CFDictionary = [
        kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms as String: [
            "asc": aacCNSData
        ]
    ] as CFDictionary

    let sampleRate = Float64(audio_config!.sampleRate)
    var formatDesc: CMAudioFormatDescription?
    var asbd = AudioStreamBasicDescription(
      mSampleRate: sampleRate,
      mFormatID: kAudioFormatMPEG4AAC,
      mFormatFlags: UInt32(MPEG4ObjectID.AAC_LC.rawValue),
      mBytesPerPacket: 0,
      mFramesPerPacket: 0,
      mBytesPerFrame: 0,
      mChannelsPerFrame: UInt32(audio_config?.numberOfChannels ?? 2), 
      mBitsPerChannel: 0,
      mReserved: 0)
    
    let status =
      CMAudioFormatDescriptionCreate(
        allocator: kCFAllocatorDefault,
        asbd: &asbd,
        layoutSize: 0,
        layout: nil,
        magicCookieSize: 0,
        magicCookie: nil,
        extensions: extensions,
        formatDescriptionOut: &formatDesc)
    
      guard status == noErr else {
        print("error")
        return nil
      }
      return formatDesc!
  }
  private func enqueueAudio(_ sb: CMSampleBuffer, retries: Int = 3) {
    
    print(CodecSwift.audioplayer.isReadyForMoreMediaData)
    if CodecSwift.audioplayer.isReadyForMoreMediaData {
        CodecSwift.audioplayer.enqueue(sb)
      let pts = CMSampleBufferGetPresentationTimeStamp(sb)
      
          switch CodecSwift.audioplayer.status {
          case .rendering:
              print("[Audio] Enqueued audio at PTS: \(pts). Status: rendering")
          case .failed:
              print("[Audio] Renderer failed: \(CodecSwift.audioplayer.error?.localizedDescription ?? "Unknown")")
          default:
              print("[Audio] Enqueued audio at PTS: \(pts). Status: \(CodecSwift.audioplayer.status)")
          }
      
    }  else {
        print("error")
    }
    CodecSwift.synchro.rate = 1.0
  }
}

