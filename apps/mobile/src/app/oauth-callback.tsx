import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';

// On the web this closes the popup and hands the redirect back; on native the OS did that already.
WebBrowser.maybeCompleteAuthSession();

export default function OAuthCallback() {
  useEffect(() => {
    router.replace('/');
  }, []);
  return null;
}
