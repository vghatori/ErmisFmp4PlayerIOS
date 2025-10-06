import type {
    ViewProps,
    HostComponent
} from 'react-native'

import codegenNativeComponent from 'react-native/Libraries/Utilities/codegenNativeComponent'

export interface NativeProps extends ViewProps {
    state?: boolean;
    playerId?: string;
}

export default codegenNativeComponent<NativeProps> (
    'CustomVideoView'
)