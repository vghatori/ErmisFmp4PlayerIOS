import type {
    ViewProps,
    HostComponent
} from 'react-native'
import codegenNativeComponent from 'react-native/Libraries/Utilities/codegenNativeComponent'

export interface NativeProps extends ViewProps {
    sourceURL : string
}

export default codegenNativeComponent<NativeProps> (
    'CustomVideoView'
) as HostComponent<NativeProps>
