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
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig, 'Phase3TestApp');
const auth = getAuth(app);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

let passed = 0;
let failed = 0;

async function runScenario(tag: string, name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const dur = Date.now() - start;
    console.log(`[PASS] (${tag}) ${name} - ${dur}ms`);
    passed++;
  } catch (err: any) {
    const dur = Date.now() - start;
    console.error(`[FAIL] (${tag}) ${name} - ${dur}ms: ${err.message}`);
    failed++;
  }
}

async function main() {
  console.log('================================================================');
  console.log('FACELOOK PHASE 3: COMPREHENSIVE SOCIAL & PERMISSIONS TEST SUITE');
  console.log(`Target Firebase Project: ${firebaseConfig.projectId}`);
  console.log(`Database ID: ${firebaseConfig.firestoreDatabaseId}`);
  console.log('================================================================');

  const testEmail = `test_p3_${Date.now()}_${Math.random().toString(36).substring(2, 7)}@example.com`;
  const testPassword = 'Password123!Secure';
  let userA: any = null;
  const targetFriendUid = `target_${Date.now()}`;
  const testPostId = `p3_post_${Date.now()}`;
  let testConvId = '';

  console.log('--- 1. Authentication & Session Verification ---');
  await runScenario('Auth', 'Create primary test user A', async () => {
    const cred = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    userA = cred.user;
    if (!userA.uid) throw new Error('User A UID missing');
    testConvId = `conv_${userA.uid}_${targetFriendUid}`;
  });

  await runScenario('Auth', 'Verify session sign out', async () => {
    await signOut(auth);
  });

  await runScenario('Auth', 'Verify session re-authentication with credentials', async () => {
    const cred = await signInWithEmailAndPassword(auth, testEmail, testPassword);
    userA = cred.user;
    if (!userA.uid) throw new Error('User A re-auth failed');
  });

  console.log('--- 2. Profile Creation & Access Boundaries ---');
  await runScenario('Profiles', 'User A creates own profile in users/{uid}', async () => {
    await setDoc(doc(db, 'users', userA.uid), {
      id: userA.uid,
      name: 'User A',
      email: testEmail,
      bio: 'Phase 3 verified user',
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Profiles', 'User A updates own bio field', async () => {
    await updateDoc(doc(db, 'users', userA.uid), {
      bio: 'Updated bio text'
    });
  });

  await runScenario('Profiles', 'Prevent User A from creating/modifying unauthorized profile document', async () => {
    try {
      await setDoc(doc(db, 'users', 'unauthorized_target_uid_999'), {
        id: 'unauthorized_target_uid_999',
        name: 'Hacked Profile',
        email: 'hacked@example.com'
      });
      throw new Error('Unauthorized profile modification was permitted!');
    } catch (e: any) {
      if (e.message && e.message.includes('permitted')) throw e;
      // Expected permission denied
    }
  });

  console.log('--- 3. Posts, Reactions & Comments ---');
  await runScenario('Posts', 'Create new post by User A', async () => {
    await setDoc(doc(db, 'posts', testPostId), {
      id: testPostId,
      authorId: userA.uid,
      authorName: 'User A',
      content: 'Phase 3 social post',
      privacy: 'public',
      likesCount: 0,
      commentsCount: 0,
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Posts', 'Add reaction in posts/{id}/likes/{uid}', async () => {
    await setDoc(doc(db, 'posts', testPostId, 'likes', userA.uid), {
      userId: userA.uid,
      reactionType: 'like',
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Posts', 'Add comment in posts/{id}/comments/{commentId}', async () => {
    const commentId = `comment_${Date.now()}`;
    await setDoc(doc(db, 'posts', testPostId, 'comments', commentId), {
      id: commentId,
      postId: testPostId,
      authorId: userA.uid,
      authorName: 'User A',
      text: 'Great post!',
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Posts', 'Delete post by author User A', async () => {
    await deleteDoc(doc(db, 'posts', testPostId));
  });

  console.log('--- 4. Friend System Authorization ---');
  await runScenario('Friends', 'Send friend request to target user', async () => {
    const ref = doc(db, 'users', targetFriendUid, 'friendRequests', userA.uid);
    await setDoc(ref, {
      senderId: userA.uid,
      senderName: 'User A',
      status: 'pending',
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Friends', 'Cancel sent friend request', async () => {
    const ref = doc(db, 'users', targetFriendUid, 'friendRequests', userA.uid);
    await deleteDoc(ref);
  });

  console.log('--- 5. Messenger & Conversation Isolation ---');
  await runScenario('Messenger', 'Create conversation room between User A and Friend Target', async () => {
    await setDoc(doc(db, 'conversations', testConvId), {
      id: testConvId,
      participantIds: [userA.uid, targetFriendUid],
      lastMessage: 'Hello!',
      lastSenderId: userA.uid,
      updatedAt: new Date().toISOString()
    });
  });

  await runScenario('Messenger', 'Send message as authorized participant', async () => {
    const msgId = `msg_${Date.now()}`;
    await setDoc(doc(db, 'conversations', testConvId, 'messages', msgId), {
      id: msgId,
      conversationId: testConvId,
      senderId: userA.uid,
      senderName: 'User A',
      text: 'How are you?',
      createdAt: new Date().toISOString()
    });
  });

  await runScenario('Messenger', 'Verify conversation deletion restriction to preserve thread integrity', async () => {
    try {
      await deleteDoc(doc(db, 'conversations', testConvId));
      throw new Error('Conversation deletion should be restricted to preserve thread history!');
    } catch (e: any) {
      if (e.message && e.message.includes('restricted')) throw e;
      // Expected permission restriction
    }
  });

  console.log('--- 6. Test Data Teardown ---');
  await runScenario('Cleanup', 'Clean up User A profile doc', async () => {
    await deleteDoc(doc(db, 'users', userA.uid));
  });

  await runScenario('Cleanup', 'Delete User A Firebase Auth record', async () => {
    if (userA) {
      await deleteUser(userA);
    }
  });

  console.log('================================================================');
  console.log('TEST SUMMARY RESULTS');
  console.log('================================================================');
  console.log(`Total Scenarios: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  if (failed === 0) {
    console.log('All Phase 3 Social & Security test scenarios passed successfully!');
    process.exit(0);
  } else {
    console.error('Some scenarios failed!');
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Phase 3 runner crashed:', err);
  process.exit(1);
});
