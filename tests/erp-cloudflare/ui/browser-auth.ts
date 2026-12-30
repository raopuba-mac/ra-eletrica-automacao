// Imported only by the disposable build on CI. Uses Auth emulator, not fake user objects.
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../../src/lib/firebase';
if (window.location.hostname !== '127.0.0.1') throw Error('SANDBOX_LOOPBACK_ONLY');
(window as any).__raTestSignIn = async () => {
  const result=await signInWithEmailAndPassword(auth,'ui-owner@example.invalid','synthetic-ui-password-2026');
  return result.user.uid;
};
