import UIKit
import AVFoundation
import VideoToolbox

@objcMembers
final class SimpleAVSampleView: UIView {

    private let displayLayer = AVSampleBufferDisplayLayer()
    private let audioplayer = AVSampleBufferAudioRenderer()
    private var controlTimebase: CMTimebase?
    
    
    override init(frame: CGRect) {
        super.init(frame: frame)
        commonInit()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        commonInit()
    }

    private func commonInit() {
        backgroundColor = UIColor.systemGray5
        displayLayer.videoGravity = .resizeAspect
        displayLayer.backgroundColor = UIColor.black.cgColor
        layer.addSublayer(displayLayer)
     
    }
    
    func setSourceURL(Id: String) {
      CodecSwift.attachId(Id: Id)
      CodecSwift.attachPlayer(videoplayer: displayLayer, audioplayers: audioplayer)
    }
    
    override func layoutSubviews() {
        super.layoutSubviews()
        displayLayer.frame = bounds
    }
    
 
    

}
