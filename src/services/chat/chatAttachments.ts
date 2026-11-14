import * as ImagePicker from 'expo-image-picker';

export async function pickChatImage() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
    base64: true,
  });

  if (result.canceled || result.assets.length === 0) return undefined;

  const asset = result.assets[0];

  if (!asset.base64) throw new Error('The selected image could not be read.');

  // Expo's image picker returns its base64 representation as JPEG.
  return {
    uri: asset.uri,
    name: asset.fileName ?? 'image.jpg',
    type: 'image/jpeg',
    size: asset.fileSize,
    dataUrl: `data:image/jpeg;base64,${asset.base64}`,
  };
}

export async function captureChatCameraImage() {
  const permission = await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    return undefined;
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
    base64: true,
  });

  if (result.canceled || result.assets.length === 0) return undefined;

  const asset = result.assets[0];

  if (!asset.base64) throw new Error('The captured camera image could not be read.');

  return {
    uri: asset.uri,
    name: asset.fileName ?? `camera_${Date.now()}.jpg`,
    type: 'image/jpeg',
    size: asset.fileSize,
    dataUrl: `data:image/jpeg;base64,${asset.base64}`,
  };
}
