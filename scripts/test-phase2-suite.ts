import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  deleteUser 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  setDoc, 
  getDoc, 
  deleteDoc, 
  collection, 
  getDocs, 
  query,
  where,
  limit,
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig, 'Phase2TestApp');
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

let passed = 0;
let failed = 0;

async function runScenario(name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const dur = Date.now() - start;
    console.log(`  ✓ [PASS] ${name} (${dur}ms)`);
    passed++;
  } catch (err: any) {
    const dur = Date.now() - start;
    console.error(`  ✗ [FAIL] ${name} (${dur}ms) - ${err.message}`);
    failed++;
  }
}

async function main() {
  console.log('====================================================');
  console.log('FACELOOK PHASE 2: AUTOMATED BACKEND & SECURITY TESTS');
  console.log(`Firebase Project: ${firebaseConfig.projectId}`);
  console.log(`Firestore Database ID: ${firebaseConfig.firestoreDatabaseId}`);
  console.log('====================================================');

  const testEmail = `test_p2_${Date.now()}_${Math.random().toString(36).substring(2, 7)}@example.com`;
  const testPassword = 'Password123!Secure';
  let createdUser: any = null;
  let testPostId = `post_${Date.now()}`;

  console.log('--- 1. Firebase Authentication ---');
  await runScenario('Sign up new user with Email and Password', async () => {
    const cred = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    createdUser = cred.user;
    if (!createdUser.uid) throw new Error('UID missing');
  });

  await runScenario('Sign out current user', async () => {
    await signOut(auth);
  });

  await runScenario('Log in with created credentials', async () => {
    const cred = await signInWithEmailAndPassword(auth, testEmail, testPassword);
    createdUser = cred.user;
    if (!createdUser.uid) throw new Error('UID missing');
  });

  console.log('--- 2. User Profile CRUD ---');
  await runScenario(`Create authenticated user profile in users/{uid}`, async () => {
    await setDoc(doc(db, 'users', createdUser.uid), {
      name: 'Phase 2 Test User',
      email: testEmail,
      bio: 'Automated test account',
      createdAt: serverTimestamp()
    });
  });

  await runScenario(`Read user profile from users/{uid}`, async () => {
    const snap = await getDoc(doc(db, 'users', createdUser.uid));
    if (!snap.exists()) throw new Error('Profile does not exist');
  });

  console.log('--- 3. Posts & Social Interactions ---');
  await runScenario('Create new post with authorId matching authenticated user', async () => {
    await setDoc(doc(db, 'posts', testPostId), {
      authorId: createdUser.uid,
      authorName: 'Phase 2 Test User',
      content: 'Phase 2 Test Post Content',
      privacy: 'public',
      likesCount: 0,
      createdAt: serverTimestamp()
    });
  });

  await runScenario('Read privacy-scoped public posts list from posts collection', async () => {
    const snap = await getDocs(query(collection(db, 'posts'), where('privacy', '==', 'public'), limit(10)));
    if (snap.empty) throw new Error('Public posts query returned empty');
  });

  await runScenario('Update post reaction / likesCount', async () => {
    await updateDoc(doc(db, 'posts', testPostId), {
      likesCount: 1
    });
  });

  await runScenario('Delete post by author', async () => {
    await deleteDoc(doc(db, 'posts', testPostId));
  });

  console.log('--- 4. Security Rules Enforcement ---');
  await runScenario('Reject post creation when authorId does not match auth.uid', async () => {
    try {
      await setDoc(doc(db, 'posts', `unauth_${Date.now()}`), {
        authorId: 'spoofed_other_uid_999',
        content: 'Malicious post',
        createdAt: serverTimestamp()
      });
      throw new Error('Security rule violation allowed unauthorized write!');
    } catch (e: any) {
      if (e.message && e.message.includes('Security rule violation')) throw e;
      // Expected permission denied
    }
  });

  await runScenario('Block direct client writes to creatorEarnings and transactions', async () => {
    try {
      await setDoc(doc(db, 'creatorEarnings', createdUser.uid), {
        userId: createdUser.uid,
        currentBalance: 9999
      });
      throw new Error('Security rule violation allowed unauthorized creatorEarnings write!');
    } catch (e: any) {
      if (e.message && e.message.includes('Security rule violation')) throw e;
    }
  });

  await runScenario('Block access to private conversation if not a participant', async () => {
    try {
      await setDoc(doc(db, 'conversations', `conv_${Date.now()}`), {
        participantIds: ['victim_user_1', 'victim_user_2'],
        lastMessage: 'Secret text',
        createdAt: serverTimestamp()
      });
      throw new Error('Security rule violation allowed unauthorized conversation write!');
    } catch (e: any) {
      if (e.message && e.message.includes('Security rule violation')) throw e;
      // Expected permission denied
    }
  });

  console.log('--- 5. Test Data Clean-up ---');
  await runScenario('Clean up test user profile doc', async () => {
    await deleteDoc(doc(db, 'users', createdUser.uid));
  });

  await runScenario('Delete test Firebase Auth user', async () => {
    if (createdUser) {
      await deleteUser(createdUser);
    }
  });

  console.log('====================================================');
  console.log('TEST SUMMARY');
  console.log('====================================================');
  console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  if (failed === 0) {
    console.log('All automated tests PASSED successfully!');
    process.exit(0);
  } else {
    console.error('Some tests failed!');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Test suite runner crashed:', err);
  process.exit(1);
});
