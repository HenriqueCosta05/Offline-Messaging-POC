import { modifier, nativeStub } from './native-stub';

export const Host = nativeStub('Host');
export const Button = nativeStub('Button');
export const FilledTonalButton = nativeStub('FilledTonalButton');
export const Text = nativeStub('Text');
export const LoadingIndicator = nativeStub('LoadingIndicator');
export const Switch = nativeStub('Switch');
export const TextField = Object.assign(nativeStub('TextField'), { Placeholder: nativeStub('Placeholder') });

export const fillMaxWidth = modifier('fillMaxWidth');
