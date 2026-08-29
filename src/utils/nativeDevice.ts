import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface DevicePosition {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number;
  heading: number | null;
  timestamp: number;
}

export interface NativePhotoResult {
  file: File;
  dataUrl: string;
}

export function isNativeDevice(): boolean {
  return Capacitor.isNativePlatform();
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Falha ao ler imagem nativa.'));
    reader.onerror = () => reject(new Error('Falha ao ler imagem nativa.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Captura via plugin nativo Capacitor Camera.
 * Usa DataUrl (não Uri) para evitar falha de fetch(webPath) no WebView Android.
 */
export async function takeNativePhoto(): Promise<NativePhotoResult> {
  if (!isNativeDevice()) throw new Error('NATIVE_CAMERA_UNAVAILABLE');

  const permissions = await Camera.requestPermissions({ permissions: ['camera'] });
  if (permissions.camera !== 'granted') throw new Error('CAMERA_PERMISSION_DENIED');

  const photo = await Camera.getPhoto({
    source: CameraSource.Camera,
    resultType: CameraResultType.DataUrl,
    quality: 95,
    allowEditing: false,
    correctOrientation: true,
    saveToGallery: false,
  });

  if (!photo.dataUrl) throw new Error('NATIVE_CAMERA_EMPTY_RESULT');

  const response = await fetch(photo.dataUrl);
  if (!response.ok) throw new Error('NATIVE_CAMERA_READ_FAILED');
  const blob = await response.blob();
  const mime = blob.type || `image/${photo.format || 'jpeg'}`;
  const extension = photo.format === 'png' ? 'png' : photo.format === 'webp' ? 'webp' : 'jpg';
  const file = new File([blob], `prova-campo-${Date.now()}.${extension}`, {
    type: mime,
    lastModified: Date.now(),
  });

  return { file, dataUrl: photo.dataUrl };
}

export async function getDevicePosition(): Promise<DevicePosition> {
  if (isNativeDevice()) {
    const permission = await Geolocation.requestPermissions();
    if (permission.location !== 'granted' && permission.coarseLocation !== 'granted') {
      throw new Error('LOCATION_PERMISSION_DENIED');
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      altitude: pos.coords.altitude,
      accuracy: pos.coords.accuracy,
      heading: pos.coords.heading,
      timestamp: pos.timestamp || Date.now(),
    };
  }

  if (!navigator.geolocation) throw new Error('LOCATION_UNAVAILABLE');

  return await new Promise<DevicePosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          altitude: pos.coords.altitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          timestamp: pos.timestamp || Date.now(),
        }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED ? 'LOCATION_PERMISSION_DENIED' : 'LOCATION_FAILED',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

function sanitizeFilename(filename: string): string {
  return filename.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-+/g, '-').slice(0, 120);
}

/**
 * Compartilha arquivo via Share + FileProvider (URI content:// temporária).
 * Requer file_paths.xml cobrindo Directory.Cache.
 */
export async function shareBase64File(
  filename: string,
  base64Data: string,
  mimeType: string,
  title: string,
): Promise<boolean> {
  if (!isNativeDevice()) return false;
  const saved = await Filesystem.writeFile({
    path: sanitizeFilename(filename),
    data: base64Data,
    directory: Directory.Cache,
    recursive: true,
  });
  await Share.share({
    title,
    text: `${title} • ${mimeType}`,
    files: [saved.uri],
    dialogTitle: `Compartilhar ${title}`,
  });
  return true;
}

export async function shareTextFile(
  filename: string,
  text: string,
  mimeType: string,
  title: string,
): Promise<boolean> {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return shareBase64File(filename, btoa(binary), mimeType, title);
}
