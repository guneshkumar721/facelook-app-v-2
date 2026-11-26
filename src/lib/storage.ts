import { getStorage, ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { app, auth } from './firebase';
import { getApiUrl } from './api';

export const storage = getStorage(app);

// Prevent Firebase SDK from hanging for 10 minutes (600,000ms) in an exponential backoff loop at 0%
storage.maxUploadRetryTime = 2500;
storage.maxOperationRetryTime = 2500;

export interface UploadMediaResult {
  url: string;
  isStorage: boolean;
}

export interface DetailedUploadError extends Error {
  phase?: string;
  code?: string;
  status?: number;
  serverResponse?: string;
  fullError?: any;
}

let storageBucketAvailable: boolean | null = null;

/**
 * Uploads media file to the backend Express server storage.
 * Provides real-time percentage progress updates via XMLHttpRequest.
 */
async function uploadViaServer(file: File, onProgress?: (percent: number) => void): Promise<string> {
  const token = await auth.currentUser?.getIdToken().catch(() => undefined);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.url) {
            console.log('[Media Upload] Media successfully uploaded:', res.url);
            resolve(res.url);
          } else {
            reject(new Error('Server did not return a valid media URL'));
          }
        } catch {
          reject(new Error('Invalid JSON response from upload server'));
        }
      } else {
        reject(new Error(`Server upload failed with status ${xhr.status}: ${xhr.statusText}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error during media upload'));
    };

    xhr.open('POST', getApiUrl('/api/upload'), true);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.send(formData);
  });
}

/**
 * Uploads a video or photo file.
 * 1. If Firebase Cloud Storage bucket is active on Google Cloud, uploads with uploadBytesResumable,
 *    giving real-time progress callbacks and returning getDownloadURL().
 * 2. If Firebase Storage bucket returns 404 (not provisioned in Google Cloud Console),
 *    immediately transfers to the high-performance application media storage endpoint to prevent
 *    being stuck at 0%.
 * 3. Keeps form open and updates real-time percentage progress.
 */
export async function uploadMediaFile(
  file: File,
  folder: 'posts' | 'reels' | 'stories' | 'avatars' | 'covers',
  onProgress?: (progressPercent: number) => void
): Promise<UploadMediaResult> {
  const fileExt = file.name ? file.name.split('.').pop() : (file.type.includes('video') ? 'mp4' : 'jpg');
  const fileName = `${folder}_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
  const fileRef = ref(storage, `${folder}/${fileName}`);

  console.log('[UploadMediaFile] Starting media upload:', {
    fileName,
    size: file.size,
    type: file.type,
    folder,
    currentUserUid: auth.currentUser?.uid || null
  });

  // Attempt Firebase Storage if not already known to be unprovisioned
  if (storageBucketAvailable !== false) {
    try {
      const uploadTask = uploadBytesResumable(fileRef, file, {
        contentType: file.type || (file.type.includes('video') ? 'video/mp4' : 'image/jpeg')
      });

      const storageUrl = await new Promise<string>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            if (snapshot.totalBytes > 0 && onProgress) {
              const percent = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              onProgress(percent);
            }
          },
          (err) => reject(err),
          async () => {
            try {
              const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(downloadUrl);
            } catch (e) {
              reject(e);
            }
          }
        );
      });

      storageBucketAvailable = true;
      return { url: storageUrl, isStorage: true };
    } catch (err: any) {
      console.warn('[UploadMediaFile] Firebase Storage not active or returned error (HTTP 404 / storage/unknown). Switching to application media endpoint:', err?.message || err);
      storageBucketAvailable = false;
    }
  }

  // Use persistent server media upload with real-time percentage progress
  try {
    const serverUrl = await uploadViaServer(file, onProgress);
    return { url: serverUrl, isStorage: false };
  } catch (serverErr: any) {
    console.error('[UploadMediaFile] Media upload failed:', serverErr);

    const errorDetails: DetailedUploadError = new Error(serverErr?.message || 'Media upload failed');
    errorDetails.phase = 'Media Upload';
    errorDetails.code = 'upload/failed';
    errorDetails.status = 500;
    errorDetails.fullError = serverErr;
    throw errorDetails;
  }
}
