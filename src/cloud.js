import { collection, deleteDoc, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, firebaseConfigured, storage } from './firebase.js';

const liveRef = () => doc(db, 'events', 'current');

export async function getUserRole(uid) {
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? snapshot.data().role : null;
}

export function subscribeLive(onValue, onError) {
  if (!firebaseConfigured) return () => {};
  return onSnapshot(liveRef(), (snapshot) => onValue(snapshot.exists() ? snapshot.data() : null), onError);
}

export function subscribeQuestions({ includeDrafts = false, includeAnswers = false } = {}, onValue, onError) {
  if (!firebaseConfigured) return () => {};
  const questionsById = new Map();
  const answersById = new Map();
  const publish = () => onValue([...questionsById.values()].map((question) => ({
    ...question,
    answer: includeAnswers ? (answersById.get(question.id)?.answer || '') : '',
  })));
  const questionQuery = includeDrafts ? query(collection(db, 'questions')) : query(collection(db, 'questions'), where('published', '==', true));
  const unQuestions = onSnapshot(questionQuery, (snapshot) => {
    questionsById.clear();
    snapshot.forEach((item) => {
      const data = item.data();
      if (includeDrafts || data.published === true) questionsById.set(item.id, { ...data, id: item.id });
    });
    publish();
  }, onError);
  let unAnswers = () => {};
  if (includeAnswers) {
    unAnswers = onSnapshot(collection(db, 'questionAnswers'), (snapshot) => {
      answersById.clear();
      snapshot.forEach((item) => answersById.set(item.id, item.data()));
      publish();
    }, onError);
  }
  return () => { unQuestions(); unAnswers(); };
}

export async function saveLiveState(state) {
  const { adminPin: _pin, ...settings } = state.settings;
  const game = { ...state.game };
  if (game.q) game.q = { ...game.q };
  if (game.q?.revealed) {
    const item = state.questions[game.round]?.find((question) => question.id === game.q.qid);
    game.revealedAnswer = item?.answer || '';
  } else game.revealedAnswer = '';
  await setDoc(liveRef(), {
    game,
    teams: state.teams,
    settings,
    log: state.log,
    updatedAt: serverTimestamp(),
  });
}

export async function saveQuestionChanges(previous, next, uid) {
  const before = new Map();
  const after = new Map();
  for (const [round, list] of Object.entries(previous)) for (const item of list || []) before.set(item.id, { ...item, round });
  for (const [round, list] of Object.entries(next)) for (const item of list || []) after.set(item.id, { ...item, round });
  const tasks = [];
  for (const [id, question] of after) {
    const old = before.get(id);
    if (old && JSON.stringify(old) === JSON.stringify(question)) continue;
    const { answer = '', ...publicQuestion } = question;
    const published = true;
    tasks.push(setDoc(doc(db, 'questions', id), {
      round: question.round,
      subject: question.subject || 'general',
      type: question.type || (question.image ? 'image' : 'text'),
      text: publicQuestion.text || '',
      image: publicQuestion.image || '',
      theme: publicQuestion.theme || '',
      published,
      authorUid: old?.authorUid || uid,
      updatedAt: serverTimestamp(),
    }));
    tasks.push(setDoc(doc(db, 'questionAnswers', id), { answer, authorUid: old?.authorUid || uid, updatedAt: serverTimestamp() }));
  }
  for (const id of before.keys()) if (!after.has(id)) {
    tasks.push(deleteDoc(doc(db, 'questions', id)));
    tasks.push(deleteDoc(doc(db, 'questionAnswers', id)));
  }
  await Promise.all(tasks);
}

export async function uploadQuestionImage(file, uid) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `questionImages/${uid}/${Date.now()}-${safeName}`;
  const target = ref(storage, path);
  await uploadBytes(target, file, { contentType: file.type });
  return getDownloadURL(target);
}
