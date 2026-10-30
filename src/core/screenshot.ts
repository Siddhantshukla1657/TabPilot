import { ImageContentPart } from '@/types/llm';

export async function captureCurrentTabScreenshot(windowId?: number): Promise<ImageContentPart | null> {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabs?.captureVisibleTab) {
      return null;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      chrome.tabs.captureVisibleTab(
        windowId ?? chrome.windows.WINDOW_ID_CURRENT,
        { format: 'jpeg', quality: 65 },
        (resultUrl) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else if (!resultUrl) {
            reject(new Error('captureVisibleTab returned empty string'));
          } else {
            resolve(resultUrl);
          }
        }
      );
    });

    const prefix = 'data:image/jpeg;base64,';
    if (dataUrl.startsWith(prefix)) {
      return {
        type: 'image',
        mimeType: 'image/jpeg',
        dataBase64: dataUrl.slice(prefix.length),
      };
    }

    return null;
  } catch (err) {
    console.warn('[TabPilot] Screenshot capture failed:', err);
    return null;
  }
}

