//
//  MediaSourceModule.swift
//  ErmisStreamNative
//
//  Created by Giáp Phan Văn on 4/10/25.
//

import Foundation

@objcMembers
class CodecSwift: NSObject {
  private let url = URL(string: "wss://streaming.ermis.network/stream-gate/software/Ermis-streaming/c6bb6751-8595-495a-ae9c-7d21b79ef834")
  private var socketSession : URLSession?
  private var socketTask : URLSessionWebSocketTask?
  override init() {
    self.socketSession = nil
    self.socketTask = nil
    super.init()
  }
  
  func startWebSocket() -> Void {
    self.socketSession = URLSession(configuration: .default)
    self.socketTask = socketSession?.webSocketTask(with: url!)
    readMessage()
  }
  
  func stopWebSocket() -> Void {
    socketTask?.cancel(with: .goingAway, reason: nil)
  }
  
  func readMessage() -> Void {
    socketTask?.resume();
    socketTask?.receive { result in
      switch result {
        case .failure(let error): print("fail : \(error)")
        case .success(let message):
          switch message {
            case .data(let data):
              print("datas : \(data)")
            case .string(let string):
              print("string : \(string)")
            @unknown default:
              break
          }
        self.readMessage()
      }
    }
  }
}
