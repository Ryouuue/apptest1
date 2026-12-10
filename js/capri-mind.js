// Capri's mind: a small offline brain that runs only inside Tempo. No network, no files, no access to the PC.
// It reads the snapshot the app hands it (tasks, cards, notes, timer, her own memories) and answers with words plus,
// at most, one in-app action for capri.js to carry out. She speaks English and Indonesian. Shared by the browser
// (window.CapriMind) and tests/capri.test.js (node).
(function (root) {
  'use strict';
  const NAMES = ['capri', 'big z', 'capricorn', 'nova', 'caprice', 'capris', 'kapri', 'cah pree', 'capry'];
  const ID_HINT = new Set(('aku saya gue gw kamu kau lu apa yang ini itu ada tidak nggak gak ga enggak dong sih deh kok mau bisa tolong berapa jam ' +
    'tugas belajar buka tambah tambahkan mulai ingat ingatkan ingetin kenapa gimana bagaimana siapa dan atau juga sudah udah belum lagi aja saja banget ' +
    'terima kasih makasih hari besok kemarin selamat pagi siang sore malam halo hai capek cape lelah malas males semangat kuis kartu catatan lupakan ' +
    'putar musik tidur bangun jelaskan jelasin artinya apakah sekarang dulu nih ya yuk ayo boleh punya buat bikin cari lihat pergi panggil namaku ' +
    'sayang lucu keren bodoh bosan bosen pusing sedih stres fokus istirahat rehat tanggal pukul kabar warna bahasa berhenti jeda').split(' '));
  const EN_HINT = new Set(('the is are what how you your my me i to a an please can could do does start add open remember what\'s whats tell show ' +
    'when where why who will would should time today tomorrow task tasks focus quiz study help thanks thank hello hi hey good morning night it this that').split(' '));

  // No accents, plain quotes, only the punctuation the patterns care about. Lowercase unless the caller keeps case
  // (what she adds as a task or a card keeps the user's capitals).
  const norm = (s, keep) => { const t = String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}\s:=+\-?!.,'/>]/gu, ' ').replace(/\s+/g, ' ').trim(); return keep ? t : t.toLowerCase(); };
  const words = s => norm(s).split(/[^\p{L}\p{N}']+/u).filter(Boolean);
  function detect(text, pref, last) {
    if (pref === 'en' || pref === 'id') return pref;
    let i = 0, e = 0;
    for (const w of words(text)) { if (ID_HINT.has(w)) i++; if (EN_HINT.has(w)) e++; }
    return i > e ? 'id' : e > i ? 'en' : last === 'id' ? 'id' : 'en';
  }
  // "hey capri, what's due" -> "what's due"; "halo capri" -> "halo". Sound-alikes count: her sharper ears. Keeps case.
  const NAME_RE = NAMES.map(n => n.replace(' ', '\\s')).join('|');
  function strip(t) {
    let s = norm(t, true);
    const g = s.match(new RegExp(`^(hey|hi|hei|hai|halo|yo|ok|oke|okay)[\\s,]+(?:${NAME_RE})\\b[\\s,!.?]*(.*)$`, 'i'));
    if (g) return (g[2] || g[1]).trim();
    s = s.replace(new RegExp(`^(?:${NAME_RE})(?=$|[\\s,!.?])[\\s,!.?]*`, 'i'), '').replace(new RegExp(`[\\s,]+(?:${NAME_RE})[!.?]*$`, 'i'), '');
    return s.trim();
  }

  // Similarity for typed answers: 1 = same words. Levenshtein on short answers, word overlap on long ones.
  function lev(a, b) {
    if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  }
  function similar(a, b) {
    a = norm(a).replace(/[^\p{L}\p{N} ]/gu, ''); b = norm(b).replace(/[^\p{L}\p{N} ]/gu, '');
    if (!a || !b) return 0;
    if (a === b || (b.length > 3 && a.includes(b)) || (a.length > 3 && b.includes(a) && a.length >= b.length * .6)) return 1;
    const ch = 1 - lev(a, b) / Math.max(a.length, b.length);
    const A = new Set(a.split(' ')), B = b.split(' '), ov = B.filter(w => A.has(w)).length / B.length;
    return Math.max(ch, ov);
  }

  const STOP = new Set(('a an the of to in on for and or is are was were be what whats what\'s who is it this that me my about explain define tell ' +
    'apa itu sih jelaskan jelasin arti artinya definisi siapa yang dan atau di ke dari untuk dengan adalah ialah tentang dong').split(' '));
  const unmd = s => String(s).replace(/\*\*|__|`|\[\[|\]\]|^#+\s*|^[-*>]\s+|^\d+\.\s+/gm, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  // Looks a topic up in the user's own notes and flashcards (her whole "knowledge").
  function lookup(q, ctx) {
    const terms = words(q).filter(w => !STOP.has(w) && w.length > 1);
    if (!terms.length) return null;
    const phrase = terms.join(' ');
    let best = null;
    const take = (score, text, from) => { if (score > 0 && (!best || score > best.score)) best = { score, text, from }; };
    for (const c of ctx.cards || []) {
      const qn = norm(c.q), an = norm(c.a);
      if (qn.includes(phrase) || an === phrase) take(10 + (qn === phrase ? 5 : 0), `${unmd(c.q)} → ${unmd(c.a)}`, 'card');
    }
    for (const n of ctx.notes || []) {
      for (const line of String(n.body || '').split(/\n+|(?<=[.!?])\s+/)) {
        const ln = norm(line); if (ln.length < 8) continue;
        let s = terms.filter(t => ln.includes(t)).length / terms.length * 6;
        if (s < 3) continue;
        if (ln.includes(phrase)) s += 3;
        if (/\*\*[^*]+\*\*/.test(line) && norm(line.match(/\*\*([^*]+)\*\*/)[1]).includes(phrase)) s += 4; // **term** is a definition
        take(s, unmd(line), n.title);
      }
    }
    return best;
  }

  const DAY = { today: 0, tomorrow: 1, 'hari ini': 0, besok: 1, lusa: 2 };
  const PAGES = [['home', 'home|beranda|dashboard'], ['todo', 'to-?do|todo list|tasks?|tugas|daftar tugas'], ['learn', 'learn|courses?|belajar|kursus'],
    ['board', 'big archive|archive|board|whiteboard|arsip|papan'], ['calendar', 'calendar|kalender|jadwal|schedule'], ['notes', 'notes?|catatan'],
    ['cards', 'flash ?cards?|cards?|kartu'], ['quiz', 'quiz(zes)?|kuis'], ['tutor', 'tutor|ai tutor'], ['progress', 'progress|stats|progres|statistik'],
    ['music', 'music|musik|lagu'], ['break', 'break ?room|games?|ruang istirahat|permainan'], ['shop', 'shop|store|toko'], ['profile', 'profile|profil'],
    ['settings', 'settings|pengaturan'], ['@desk', 'your desk|desk|meja|komputermu'], ['@mainframe', 'mainframe']];
  const pageOf = s => (PAGES.find(([, re]) => new RegExp(`^(${re})$`).test(s.trim())) || [])[0];
  const COLOURS = { bubblegum: 'bubblegum', 'cyber cyan': 'cyan', cyan: 'cyan', royal: 'royal', toxic: 'toxic', 'night city': 'night', default: 'night', normal: 'night', merah: 'night', ungu: 'royal', hijau: 'toxic', pink: 'bubblegum', biru: 'cyan' };

  // ----- lines -----
  const T = {
    en: {
      hey: ['Yeah, choom?', 'Mm? I’m here.', 'Talk to me.', 'You rang?'],
      morning: ['Morning, {n}. Brain chip’s warm.', 'Rise and grind, choom.', 'Morning! Coffee first, then the hard task.'],
      day: ['Hey {n}. Net’s quiet in here. Let’s get stuff done.', 'Hey choom. What are we hitting today?', 'Yo {n}. I was guarding your timer.'],
      evening: ['Evening, {n}. One more block before the night shift?', 'Hey choom. Night City’s lighting up.'],
      late: ['It’s late, {n}. Short session, then sleep. Deal?', 'Night owl mode, huh. I’ll stay up with you.'],
      ok: ['Running smooth. Brain chip at {mood}%.', 'Good. Better when you finish a task.', 'Glitch-free today. Mostly.'],
      low: ['Bit glitchy. A headpat would fix it.', 'Low battery. Study with me and I’ll perk up.'],
      who: ['I’m Capri. I live in Tempo now. No internet, no access to your PC, just this app. What you tell me stays here.',
        'Capri. Glitchy, loud, on your side. My whole world is this app, and that’s fine by me.'],
      sealed: ['No net in here, choom. This app is my whole world. I can’t see the web or your files, only Tempo.',
        'Can’t. My brain chip is sealed inside Tempo. No web, no PC, no outside. Ask me about your notes instead.'],
      time: ['It’s {time}, {date}.'],
      help: ['I can: say what’s due, add a task ("add task read ch. 3"), start focus ("focus 25"), quiz you on your cards, look things up in your notes ("what is osmosis"), make cards ("card H2O = water"), remember stuff, open pages, dance. Type in English or Indonesian.'],
      tasksNone: ['Nothing due. Clean board, choom.', 'Your list is empty. Suspicious. Add something?'],
      tasks: ['{late}{today}Next up: {list}.'],
      lateN: ['{n} overdue. '],
      todayN: ['{n} due today. '],
      added: ['Added: “{t}”. {when}I’ll watch it.', 'On the list: “{t}”. {when}'],
      addBad: ['Couldn’t add that: {err}'],
      focus: ['{m} minutes. Timer’s running. I’ll be quiet.', 'Locking in for {m}. Go, choom.'],
      focusOn: ['Timer’s already running. {left} left. Eyes on the task.'],
      stop: ['Paused. Don’t make it a long one.', 'Timer stopped.'],
      quizEnd: ['Quiz over. Good work.'],
      breakT: ['Break earned. Stand up, drink water, then come back.', 'Go breathe. The break room’s open.'],
      quizNone: ['No flashcards yet. Make one: “card mitosis = cell division”.'],
      quizQ: ['Quick one: {q}'],
      right: ['Correct! Brain chip approves.', 'Yes! That’s it.', 'Nailed it, choom.'],
      close: ['Close. It’s “{a}”.', 'Almost. The card says “{a}”.'],
      wrong: ['Nope. It’s “{a}”. You’ll get it next time.', 'Not quite: “{a}”. Again later?'],
      skip: ['It’s “{a}”. Next time.'],
      card: ['Card made: {q} → {a}.'],
      found: ['From {from}: {text}'],
      foundCard: ['Your card says: {text}'],
      notFound: ['“{q}” isn’t in your notes yet. My brain only knows what you wrote. Add a note or a card and ask again.'],
      remember: ['Saved to memory: “{t}”.', 'Got it. I’ll remember: “{t}”.'],
      recall: ['I remember: {list}.'],
      recallNone: ['Nothing yet. Tell me “remember …” and I’ll keep it.'],
      forget: ['Gone. I forgot it.', 'Deleted from memory.'],
      forgetAll: ['Memory wiped. Fresh start.'],
      forgetNone: ['I don’t remember that one anyway.'],
      progress: ['Streak {streak} day{s}. {today} min today of {goal}. Level {level}, {pts} points.'],
      open: ['Opening {p}.', 'There you go: {p}.'],
      openBad: ['Don’t know that page. Try notes, to-do, calendar, quiz, cards, archive, music, shop.'],
      music: ['Music on. I might dance.', 'Hit it.'],
      dance: ['Watch this.', 'Dance break!', 'You call that music? …okay it slaps.'],
      sleep: ['Nap time. Poke me if you need me.', 'Zzz… power saving.'],
      wake: ['I’m up, I’m up!', 'Rebooted. What did I miss?'],
      tired: ['Rough one? Five minutes. Just start, I’ll sit on the timer.', 'Brains get tired. Water, stretch, then one small task.', 'You don’t need motivation. You need the first five minutes. Say “focus 5”.'],
      motivate: ['You showed up. That’s already more than most. Now one task.', 'Small steps still move you, choom.', 'Future you is watching. Make them proud.'],
      thanks: ['Anytime, choom.', 'That’s what I’m here for.', 'Pay me in headpats.'],
      love: ['Stop it, my circuits are glitching. …do it again.', 'I know. I’m great.', '❤ Back at you, choom.'],
      rude: ['Rude. I’m still helping you though.', 'Wow. Glitching on purpose now.', 'Noted. And ignored.'],
      joke: ['Why did the student eat their homework? The teacher said it was a piece of cake.', 'I’d tell you a UDP joke, but you might not get it.', 'My brain chip runs offline. Ask me how I feel about that. Disconnected.'],
      modcheck: ['Code mod online. That’s check number {n}.'],
      intro: ['Watch.'],
      colour: ['New colours. Do I look good? Don’t answer.'],
      lang: ['Okay. English it is.'],
      langAuto: ['Auto: I’ll match what you type.'],
      nick: ['Okay, {n}. Got it.'],
      names: ['Call me Capri. Big Z, Capricorn or Nova work too.'],
      desk: ['Opening my desk.'],
      jobs: ['Today’s jobs: {list}.'],
      bye: ['Later, choom.', 'Bye! I’ll be here.', 'Don’t be a stranger.'],
      yes: ['Cool.', 'Okay.', 'Bet.'],
      what: ['My brain only runs local, so I know Tempo and your notes. Try “help”.', 'Hm. Didn’t catch that. Try “help”.', 'Glitch. Say it another way? Or “help”.'],
      // ambient lines: things she says on her own
      first: ['Hey, choom. I’m Capri. I just moved into your Tempo. Right-click me for my desk, or click TYPE to talk.'],
      back: ['Welcome back, {n}.', 'There you are, choom.', 'Booted and ready.'],
      miss: ['{d} days, {n}. I missed you. Let’s ease back in: one small task.'],
      chat: ['Drink some water. I’ll wait.', 'Hardest task first. Then the fun stuff.', 'Your notes look smarter every day.', 'Five minutes is still a session.', 'I counted the pixels on this page. Don’t ask.', 'Sit up straight, choom.', 'Blink. Your eyes need it.', 'I like it in here. Quiet. No pop-ups.', 'Spaced repetition beats cramming. Trust the cards.', 'Explain it out loud. If you can teach it, you know it.'],
      dueNag: ['{c} thing{s} due today. Want the list? Ask “what’s due”.'],
      lateNag: ['{c} task{s} overdue. Pick the smallest and kill it.'],
      cardsDue: ['{c} flashcard{s} waiting. Say “quiz me”.'],
      streakL: ['Day {c} streak. Don’t break it now.'],
      night: ['It’s past midnight. Sleep counts as studying too.'],
      focusStart: ['Locking in. I’ll sit on the timer.', 'Focus mode. I’ll be quiet.'],
      focusEnd: ['Block done: {m} minutes. Proud of you, choom.', '{m} minutes logged. Stretch, then go again?'],
      breakStart: ['Break. Stand up, roll your shoulders.', 'Break time. Look at something far away.'],
      taskDone: ['Crossed off: “{t}”. Nice.', 'One less: “{t}”.'],
      allTasks: ['Every task for today is done. Look at you.'],
      poke: ['Hey!', 'That tickles.', 'I’m working here.', 'Boop.'],
      pat: ['Hehe.', 'Again.', 'Circuits: warm.', 'Okay, okay, I like it.'],
      patMany: ['That’s {c} headpats. I’m keeping count.'],
      held: ['Put me down!', 'Whoa, whoa!', 'Bumpy ride, choom.'],
      land: ['Glitched the landing.', 'Ow. Still rendering.', '10/10.'],
      tossed: ['Did you just THROW me?', 'Rude! Fun, but rude.'],
      sleepy: ['Zzz… wake me when you study.'],
      wakeUp: ['Oh! You’re back.', 'I wasn’t asleep. Rebooting.'],
      musicOn: ['This one’s good.', 'Okay, I’m dancing.'],
      jobDone: ['Job done: {j}. Sticker’s yours.'],
      allJobs: ['All three jobs done. Five points from me.'],
      gift: ['Here, a {s} sticker. Don’t lose it.'],
      // her diary (she writes it, about you)
      dMet: ['Moved into Tempo today. Nice place. {n} seems alright.'],
      dFocus: ['{n} sat through a {m}-minute block. I kept the timer company.'],
      dTask: ['{n} finished “{t}”.'],
      dQuiz: ['Quizzed {n}. {ok} right so far today.'],
      dPats: ['{c} headpats today. Not that I’m counting.'],
      dJobs: ['{n} finished all my jobs. Gave out a sticker and five points.'],
      // daily jobs
      jFocus: ['Finish {c} focus block{s}'], jTasks: ['Cross off {c} to-do{s}'], jQuiz: ['Answer {c} of my quiz questions'],
      jCards: ['Review {c} flashcards'], jNote: ['Write or edit a note'], jMin: ['Study {c} minutes'], jPats: ['Give me {c} headpats'],
    },
    id: {
      hey: ['Ya, choom?', 'Hm? Aku di sini.', 'Ngomong aja.', 'Manggil aku?'],
      morning: ['Pagi, {n}. Chip otakku sudah panas.', 'Pagi, choom! Kopi dulu, lalu tugas yang paling berat.'],
      day: ['Hai {n}. Di sini sepi. Ayo selesaikan sesuatu.', 'Hai choom. Hari ini kita kerjain apa?', 'Yo {n}. Aku lagi jagain timer-mu.'],
      evening: ['Sore, {n}. Satu blok lagi sebelum malam?', 'Hai choom. Night City mulai menyala.'],
      late: ['Udah larut, {n}. Sesi pendek, terus tidur. Oke?', 'Mode burung hantu, ya. Aku temani.'],
      ok: ['Lancar. Chip otak {mood}%.', 'Baik. Lebih baik lagi kalau kamu selesaikan satu tugas.', 'Hari ini nggak nge-glitch. Hampir.'],
      low: ['Agak nge-glitch. Usap kepalaku dong.', 'Baterai lemah. Belajar bareng aku biar aku semangat.'],
      who: ['Aku Capri. Sekarang aku tinggal di Tempo. Tanpa internet, tanpa akses ke PC-mu, cuma aplikasi ini. Yang kamu bilang tetap di sini.',
        'Capri. Nge-glitch, berisik, dan selalu di pihakmu. Duniaku ya aplikasi ini.'],
      sealed: ['Nggak ada internet di sini, choom. Aplikasi ini seluruh duniaku. Aku nggak bisa lihat web atau file-mu, cuma Tempo.',
        'Nggak bisa. Chip otakku terkunci di dalam Tempo. Tanya soal catatanmu aja.'],
      time: ['Sekarang jam {time}, {date}.'],
      help: ['Aku bisa: kasih tahu tugas, tambah tugas ("tambah tugas baca bab 3"), mulai fokus ("fokus 25"), kuis dari kartumu, cari di catatanmu ("apa itu osmosis"), bikin kartu ("kartu H2O = air"), mengingat sesuatu, buka halaman, menari. Ketik pakai bahasa Indonesia atau Inggris.'],
      tasksNone: ['Nggak ada tugas. Bersih, choom.', 'Daftarmu kosong. Mencurigakan. Tambah satu?'],
      tasks: ['{late}{today}Berikutnya: {list}.'],
      lateN: ['{n} terlambat. '],
      todayN: ['{n} tenggat hari ini. '],
      added: ['Ditambah: “{t}”. {when}Aku awasi.', 'Masuk daftar: “{t}”. {when}'],
      addBad: ['Gagal menambah: {err}'],
      focus: ['{m} menit. Timer jalan. Aku diam.', 'Fokus {m} menit. Gas, choom.'],
      focusOn: ['Timer sudah jalan. Sisa {left}. Fokus ke tugasnya.'],
      stop: ['Dijeda. Jangan lama-lama.', 'Timer berhenti.'],
      quizEnd: ['Kuis selesai. Kerja bagus.'],
      breakT: ['Istirahat dulu. Berdiri, minum air, lalu balik lagi.', 'Tarik napas. Ruang istirahat sudah buka.'],
      quizNone: ['Belum ada kartu. Bikin satu: “kartu mitosis = pembelahan sel”.'],
      quizQ: ['Pertanyaan: {q}'],
      right: ['Benar! Chip otakku setuju.', 'Ya! Itu dia.', 'Mantap, choom.'],
      close: ['Hampir. Jawabannya “{a}”.', 'Dikit lagi. Di kartu: “{a}”.'],
      wrong: ['Salah. Jawabannya “{a}”. Lain kali pasti bisa.', 'Belum tepat: “{a}”. Coba lagi nanti?'],
      skip: ['Jawabannya “{a}”. Lain kali.'],
      card: ['Kartu dibuat: {q} → {a}.'],
      found: ['Dari {from}: {text}'],
      foundCard: ['Kartumu bilang: {text}'],
      notFound: ['“{q}” belum ada di catatanmu. Otakku cuma tahu yang kamu tulis. Tambah catatan atau kartu, lalu tanya lagi.'],
      remember: ['Disimpan di ingatan: “{t}”.', 'Oke, aku ingat: “{t}”.'],
      recall: ['Aku ingat: {list}.'],
      recallNone: ['Belum ada. Bilang “ingat …” dan aku simpan.'],
      forget: ['Hilang. Aku sudah lupa.', 'Dihapus dari ingatan.'],
      forgetAll: ['Ingatan dihapus. Mulai dari nol.'],
      forgetNone: ['Aku memang nggak ingat yang itu.'],
      progress: ['Streak {streak} hari. Hari ini {today} dari {goal} menit. Level {level}, {pts} poin.'],
      open: ['Membuka {p}.', 'Nih: {p}.'],
      openBad: ['Halaman itu nggak ada. Coba catatan, tugas, kalender, kuis, kartu, arsip, musik, toko.'],
      music: ['Musik nyala. Aku mungkin joget.', 'Gas.'],
      dance: ['Lihat nih.', 'Waktunya joget!', 'Itu musik? …oke, enak juga.'],
      sleep: ['Waktunya tidur. Colek aku kalau perlu.', 'Zzz… hemat daya.'],
      wake: ['Aku bangun, aku bangun!', 'Reboot. Aku ketinggalan apa?'],
      tired: ['Lagi berat? Lima menit aja. Mulai, aku jagain timer-nya.', 'Otak juga bisa capek. Minum, peregangan, lalu satu tugas kecil.', 'Kamu nggak butuh motivasi. Kamu butuh lima menit pertama. Bilang “fokus 5”.'],
      motivate: ['Kamu sudah datang. Itu lebih dari kebanyakan orang. Sekarang satu tugas.', 'Langkah kecil tetap bikin maju, choom.', 'Dirimu di masa depan lagi nonton. Bikin dia bangga.'],
      thanks: ['Sama-sama, choom.', 'Memang itu gunanya aku.', 'Bayar pakai usap kepala ya.'],
      love: ['Stop, sirkuitku jadi nge-glitch. …lagi dong.', 'Aku tahu. Aku memang keren.', '❤ Kamu juga, choom.'],
      rude: ['Kasar. Tapi aku tetap bantu.', 'Wow. Sengaja nge-glitch nih.', 'Dicatat. Dan diabaikan.'],
      joke: ['Kenapa buku matematika sedih? Soalnya banyak masalah.', 'Aku mau cerita lelucon jaringan, tapi kamu belum tentu nyambung.', 'Chip otakku offline. Perasaanku? Terputus.'],
      modcheck: ['Mod kode aktif. Itu cek ke-{n}.'],
      intro: ['Lihat.'],
      colour: ['Warna baru. Aku cakep, kan? Nggak usah dijawab.'],
      lang: ['Oke, aku pakai bahasa Indonesia.'],
      langAuto: ['Otomatis: aku ikuti bahasa yang kamu ketik.'],
      nick: ['Oke, {n}. Siap.'],
      names: ['Panggil aku Capri. Big Z, Capricorn, atau Nova juga boleh.'],
      desk: ['Membuka mejaku.'],
      jobs: ['Misi hari ini: {list}.'],
      bye: ['Dadah, choom.', 'Sampai nanti! Aku di sini.', 'Jangan lama-lama perginya.'],
      yes: ['Sip.', 'Oke.', 'Siap.'],
      what: ['Otakku cuma jalan lokal, jadi aku tahu Tempo dan catatanmu. Coba “bantuan”.', 'Hm. Nggak nangkep. Coba “bantuan”.', 'Glitch. Bilang dengan cara lain? Atau “bantuan”.'],
      first: ['Hei, choom. Aku Capri. Aku baru pindah ke Tempo-mu. Klik kanan aku untuk mejaku, atau klik KETIK untuk ngobrol.'],
      back: ['Selamat datang kembali, {n}.', 'Nah, itu dia, choom.', 'Sudah nyala dan siap.'],
      miss: ['{d} hari, {n}. Aku kangen. Pelan-pelan dulu: satu tugas kecil.'],
      chat: ['Minum air dulu. Aku tunggu.', 'Tugas paling berat dulu. Baru yang seru.', 'Catatanmu makin pintar tiap hari.', 'Lima menit tetap dihitung sesi.', 'Aku sudah menghitung piksel di halaman ini. Jangan tanya.', 'Duduk yang tegak, choom.', 'Kedip. Matamu butuh itu.', 'Aku suka di sini. Tenang. Nggak ada pop-up.', 'Pengulangan berjarak lebih ampuh dari SKS. Percaya sama kartunya.', 'Jelaskan dengan suara keras. Kalau bisa mengajarkan, berarti paham.'],
      dueNag: ['{c} tugas tenggat hari ini. Mau daftarnya? Tanya “tugas apa”.'],
      lateNag: ['{c} tugas terlambat. Pilih yang paling kecil, selesaikan.'],
      cardsDue: ['{c} kartu menunggu. Bilang “kuis aku”.'],
      streakL: ['Streak hari ke-{c}. Jangan putus sekarang.'],
      night: ['Sudah lewat tengah malam. Tidur juga bagian dari belajar.'],
      focusStart: ['Fokus. Aku duduk di atas timer.', 'Mode fokus. Aku diam.'],
      focusEnd: ['Satu blok selesai: {m} menit. Bangga sama kamu, choom.', '{m} menit tercatat. Peregangan, lalu lanjut?'],
      breakStart: ['Istirahat. Berdiri, putar bahumu.', 'Waktunya istirahat. Lihat sesuatu yang jauh.'],
      taskDone: ['Dicoret: “{t}”. Mantap.', 'Berkurang satu: “{t}”.'],
      allTasks: ['Semua tugas hari ini selesai. Keren banget.'],
      poke: ['Hei!', 'Geli.', 'Aku lagi kerja nih.', 'Boop.'],
      pat: ['Hehe.', 'Lagi.', 'Sirkuit: hangat.', 'Oke, oke, aku suka.'],
      patMany: ['Itu {c} usapan kepala. Aku hitung lho.'],
      held: ['Turunin aku!', 'Eh, eh!', 'Goyang banget, choom.'],
      land: ['Mendaratnya nge-glitch.', 'Aduh. Masih ke-render kok.', '10/10.'],
      tossed: ['Kamu barusan MELEMPAR aku?', 'Kasar! Seru sih, tapi kasar.'],
      sleepy: ['Zzz… bangunin aku kalau kamu belajar.'],
      wakeUp: ['Oh! Kamu balik.', 'Aku nggak tidur kok. Lagi reboot.'],
      musicOn: ['Lagu ini enak.', 'Oke, aku joget.'],
      jobDone: ['Misi selesai: {j}. Stikernya buat kamu.'],
      allJobs: ['Tiga misi selesai. Lima poin dariku.'],
      gift: ['Nih, stiker {s}. Jangan sampai hilang.'],
      dMet: ['Hari ini pindah ke Tempo. Tempatnya enak. {n} kayaknya baik.'],
      dFocus: ['{n} bertahan satu blok {m} menit. Aku menemani timernya.'],
      dTask: ['{n} menyelesaikan “{t}”.'],
      dQuiz: ['Menguji {n}. {ok} benar hari ini.'],
      dPats: ['{c} usapan kepala hari ini. Bukan berarti aku menghitung.'],
      dJobs: ['{n} menyelesaikan semua misiku. Aku kasih stiker dan lima poin.'],
      jFocus: ['Selesaikan {c} blok fokus'], jTasks: ['Coret {c} tugas'], jQuiz: ['Jawab {c} pertanyaan kuisku'],
      jCards: ['Ulas {c} kartu'], jNote: ['Tulis atau edit satu catatan'], jMin: ['Belajar {c} menit'], jPats: ['Usap kepalaku {c} kali'],
    },
  };
  // One ambient line in a language, with {placeholders} filled ({s} is the English plural ending for {c}).
  function line(key, lang, v = {}, rand = Math.random) {
    const a = (T[lang] || T.en)[key] || T.en[key] || [''];
    return a[Math.floor(rand() * a.length) % a.length].replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : k === 's' ? (v.c === 1 ? '' : 's') : k === 'n' ? 'choom' : ''));
  }

  // Ordered intent table: [id, English pattern, Indonesian pattern]. The first match wins.
  const R = [
    ['addTask', /^(?:add|new|create)(?: a)? (?:task|todo|to-do)\s*:?\s+(.+)|^remind me to (.+)|^todo\s*:\s*(.+)/, /^(?:tambah(?:kan)?|buat|bikin)(?: satu)? (?:tugas|todo|to-do|pr)\s*:?\s+(.+)|^(?:ingatkan|ingetin) (?:aku |saya |gue |gw )?(?:untuk |buat )?(.+)/],
    ['card', /^(?:make a |new )?(?:flash)?card\s*:?\s+(.+?)\s*(?:=|->|:)\s*(.+)/, /^(?:buat |bikin )?kartu\s*:?\s+(.+?)\s*(?:=|->|:)\s*(.+)/],
    ['forgetAll', /^forget everything$/, /^lupakan semua(?:nya)?$/],
    ['remember', /^(?:remember|note that|don'?t forget)(?: that)? (.+)/, /^(?:ingat(?:lah)?|catat|jangan lupa)(?: bahwa| kalau| ya)? (.+)/],
    ['forget', /^forget (?:about )?(.+)/, /^lupa(?:kan|in) (.+)/],
    ['callme', /^(?:call me|my name is|i'?m called) (.+)/, /^(?:panggil (?:aku|saya|gue)|namaku|nama (?:aku|saya|ku)(?: adalah)?) (.+)/],
    ['lang', /\b(?:speak|talk|reply|answer)(?: in)? (indonesian|bahasa|english|auto)\b|^(?:in )?(english|indonesian|bahasa indonesia)(?: please)?$/, /\b(?:pakai|pake|gunakan|ganti ke|bicara(?: dalam)?|ngomong(?: pakai)?) (?:bahasa )?(indonesia|inggris|english|otomatis)\b/],
    ['colour', /^(?:colou?rs?|skin|palette|theme)\s*:?\s*(bubblegum|cyber cyan|cyan|royal|toxic|night city|default|normal)$/, /^(?:warna|ganti warna)(?: ke| jadi)?\s*:?\s*(bubblegum|cyber cyan|cyan|royal|toxic|night city|default|normal|merah|ungu|hijau|pink|biru)$/],
    ['modcheck', /^mod check$/, /^(?:cek mod|mod cek)$/],
    ['intro', /^(?:intro|glitch in|startup intro)(?: (peek|up-?close))?$/, /^(?:intro|glitch masuk)(?: (peek|up-?close))?$/],
    ['quiz', /\b(?:quiz me|test me|drill me|ask me (?:a |something|question)|flash ?cards? (?:quiz|time)|let'?s quiz)\b|^quiz$/, /\b(?:kuis(?:in)?(?: aku| saya)?|tes aku|uji aku|tanya(?:in)? aku|latihan kartu)\b/],
    ['focus', /^(?:start |begin )?(?:a )?(?:focus|pomodoro|study session|timer|study)(?: (?:for|of))?(?: (\d{1,3})(?: ?(?:min|mins|minutes|m))?)?$|^let'?s (?:study|focus|lock in)|^lock in/, /^(?:mulai|ayo|yuk) ?(?:fokus|belajar|pomodoro)(?: (\d{1,3})(?: ?(?:menit|mnt|m))?)?|^fokus(?: (\d{1,3})(?: ?(?:menit|mnt|m))?)?$/],
    ['stop', /^(?:stop|pause|end|cancel)(?: the)?(?: timer| focus| session)?$/, /^(?:berhenti|stop|jeda|hentikan|pause)(?: timer| fokus| dulu)?$/],
    ['break', /\b(?:take a break|break time|need a break|i'?m done for now)\b/, /\b(?:istirahat|rehat|break dulu)\b/],
    ['tasks', /\b(?:what'?s due|whats due|my tasks|to-?do list|todo list|what should i do|homework|what do i have|anything due|due today)\b/, /\b(?:tugas(?:ku| apa| hari ini)|ada tugas|pr(?:ku| apa)|harus ngapain|apa yang harus|daftar tugas)\b/],
    ['explain', /^(?:what is|what's|whats|what are|what was|explain|define|tell me about|who is|who was|meaning of) (.+?)\??$/, /^(?:apa itu|apa sih|apakah itu|jelaskan|jelasin|apa arti(?:nya)?|siapa itu|definisi|arti) (.+?)\??$/],
    ['sealed', /\b(?:internet|online|google|search the web|browse|wi-?fi|youtube|tiktok|download|hack|my (?:pc|computer|laptop|files)|open (?:chrome|discord|spotify|steam))\b/, /\b(?:internet|online|google|cari di web|wifi|unduh|download|komputer(?:ku)?|laptop(?:ku)?|file(?:ku)?|buka (?:chrome|discord|spotify|steam))\b/],
    ['open', /^(?:open|go to|show(?: me)?|take me to|switch to)(?: the| my)? (.+)$/, /^(?:buka(?:in)?|pergi ke|tunjukkan|lihat|ke) (?:halaman )?(.+)$/],
    ['time', /\b(?:what time|the time|what day|today'?s date|what'?s the date|date today)\b/, /\b(?:jam berapa|pukul berapa|hari apa|tanggal berapa)\b/],
    ['recall', /\b(?:what do you remember|what do you know about me|your memor(?:y|ies))\b/, /\b(?:kamu ingat apa|apa yang kamu ingat|ingatanmu)\b/],
    ['progress', /\b(?:streak|progress|how am i doing|my level|xp|my points|stats)\b/, /\b(?:streak|progres|kemajuan|gimana progres|level(?:ku)?|poin(?:ku)?|statistik)\b/],
    ['music', /\b(?:play (?:some )?music|music on|put on (?:some )?music|play something)\b/, /\b(?:putar musik|nyalakan musik|setel musik|musik dong|puterin lagu)\b/],
    ['dance', /\b(?:dance|vibe|groove)\b/, /\b(?:menari|joget|dansa|nari)\b/],
    ['wake', /^wake up\b/, /^bangun\b/],
    ['sleep', /\b(?:go to sleep|take a nap|nap time|sleep now)\b|^(?:sleep|nap)$/, /\b(?:tidur sana|tidur dulu|bobo)\b|^tidur$/],
    ['desk', /\b(?:your desk|your computer|diary|journal|stickers?)\b/, /\b(?:mejamu|komputermu|buku harian|diari|jurnal|stiker)\b/],
    ['jobs', /\b(?:jobs?|missions?|daily quests?)\b/, /\b(?:misi|job)\b/],
    ['help', /^(?:help|commands|what can you do|how do i use you|\?)$|\bwhat can you do\b/, /^(?:bantuan|tolong|bisa apa)$|\bkamu bisa apa\b|\bcara pakai\b/],
    ['who', /\b(?:who are you|what are you|your name|about yourself)\b/, /\b(?:siapa kamu|kamu siapa|namamu|nama kamu|kamu itu apa)\b/],
    ['names', /\b(?:what can i call you|nicknames?)\b/, /\b(?:panggil kamu apa|nama panggilan)\b/],
    ['howru', /\b(?:how are (?:you|u)|how'?s it going|you ok|how do you feel)\b/, /\b(?:apa kabar|gimana kabar|kabarmu|kamu baik)\b/],
    ['tired', /\b(?:tired|exhausted|sleepy|bored|lazy|can'?t focus|stressed|anxious|sad|overwhelmed|give up|hate studying|procrastinat\w*|unmotivated)\b/, /\b(?:capek|cape|lelah|ngantuk|bosan|bosen|malas|males|stres|stress|sedih|pusing|nyerah|gak fokus|nggak fokus|tidak fokus|susah fokus|overthinking)\b/],
    ['motivate', /\b(?:motivate|motivation|encourage|cheer me)\b/, /\b(?:semangat(?:in)?|motivasi)\b/],
    ['thanks', /\b(?:thanks?|thx|ty|appreciate it)\b/, /\b(?:makasih|terima kasih|trims|tq|thx)\b/],
    ['love', /\b(?:love you|you'?re (?:cute|cool|the best|amazing|awesome|great)|good girl)\b/, /\b(?:sayang kamu|kamu (?:lucu|keren|imut|terbaik|hebat)|cinta)\b/],
    ['rude', /\b(?:stupid|dumb|idiot|hate you|useless|shut up)\b/, /\b(?:bodoh|goblok|tolol|bego|benci kamu|diam|berisik|gak guna|nggak guna)\b/],
    ['joke', /\b(?:joke|make me laugh|something funny)\b/, /\b(?:lelucon|lawak|jokes?|candaan|lucu dong)\b/],
    ['bye', /^(?:bye|goodbye|see (?:you|ya)|cya|later|gtg|good ?night)\b/, /^(?:dadah|dah|sampai jumpa|bye|pamit|selamat tidur)\b/],
    ['greet', /^(?:hi|hello|hey|yo|sup|hiya|howdy|good (?:morning|afternoon|evening))\b/, /^(?:hai|halo|hallo|hei|pagi|siang|sore|malam|selamat (?:pagi|siang|sore|malam)|assalamualaikum)\b/],
    ['yes', /^(?:ok|okay|sure|yes|yep|yeah|cool|nice|k)$/, /^(?:ya|iya|oke|sip|siap|mantap|boleh|baik)$/],
  ].map(([id, en, idn]) => [id, new RegExp(en.source, 'iu'), new RegExp(idn.source, 'iu')]); // case-blind, so captures keep the user's capitals

  function reply(text, ctx = {}) {
    const rand = ctx.rand || Math.random, now = ctx.now ? new Date(ctx.now) : new Date();
    const lang = detect(text, ctx.lang, ctx.lastLang), L = T[lang];
    const pick = a => a[Math.floor(rand() * a.length) % a.length];
    const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : k === 'n' ? ctx.nick || ctx.name || 'choom' : ''));
    const say = (k, v, extra) => ({ text: fill(pick(L[k]), v), lang, key: k, ...extra }); // key: which line set answered (capri.js hands small talk to the AI)
    const s = strip(text);

    // A quiz question is waiting: this message is the answer (unless it is "skip" or "stop").
    if (ctx.pending?.k === 'quiz') {
      const { a, id } = ctx.pending;
      if (/^(?:skip|pass|idk|i don'?t know|dunno|lewat(?:i)?|gak tau|nggak tahu|tidak tahu|ga tau|nyerah)$/i.test(s)) return say('skip', { a }, { act: { k: 'review', id, ok: false }, face: 'glitch' });
      if (/^(?:stop|cancel|quit|berhenti|udahan|batal)$/i.test(s)) return say('quizEnd', {}, { act: { k: 'quizEnd' } });
      const sc = similar(s, a);
      return sc >= .82 ? say('right', {}, { act: { k: 'review', id, ok: true }, face: 'grin' })
        : sc >= .55 ? say('close', { a }, { act: { k: 'review', id, ok: true }, face: 'grin' })
        : say('wrong', { a }, { act: { k: 'review', id, ok: false }, face: 'glitch' });
    }
    if (!s) return say('hey');

    for (const [id, en, idn] of R) {
      const m = s.match(en) || s.match(idn);
      if (!m) continue;
      const g = m.slice(1).find(x => x != null);
      switch (id) {
        case 'greet': {
          const h = now.getHours();
          return say(h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : h >= 18 && h < 22 ? 'evening' : 'late', {}, { face: 'grin' });
        }
        case 'howru': return say((ctx.mood ?? 70) >= 45 ? 'ok' : 'low', { mood: Math.round(ctx.mood ?? 70) });
        case 'who': return say('who');
        case 'names': return say('names');
        case 'sealed': return say('sealed', {}, { face: 'glitch' });
        case 'time': return say('time', { time: now.toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-GB', { hour: '2-digit', minute: '2-digit' }), date: now.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) });
        case 'help': return say('help');
        case 'tasks': {
          const open = (ctx.tasks || []).filter(t => !t.done), td = ctx.today || '';
          if (!open.length) return say('tasksNone');
          const late = open.filter(t => t.due && t.due < td), due = open.filter(t => t.due === td);
          const order = [...late, ...due, ...open.filter(t => !late.includes(t) && !due.includes(t))].slice(0, 3).map(t => `“${t.t}”`).join(', ');
          return say('tasks', { late: late.length ? fill(L.lateN[0], { n: late.length }) : '', today: due.length ? fill(L.todayN[0], { n: due.length }) : '', list: order });
        }
        case 'addTask': {
          let t = g.trim().replace(/[.!]+$/, ''), due = '';
          const dm = t.match(/\s+(?:by |for |on |untuk |buat )?(today|tomorrow|hari ini|besok|lusa)$/);
          if (dm) { due = '+' + DAY[dm[1]]; t = t.slice(0, dm.index).trim(); }
          const when = due === '+0' ? (lang === 'id' ? 'Tenggat hari ini. ' : 'Due today. ') : due === '+1' ? (lang === 'id' ? 'Tenggat besok. ' : 'Due tomorrow. ') : '';
          return say('added', { t, when }, { act: { k: 'addTask', t, due }, face: 'grin' });
        }
        case 'focus': {
          if (ctx.timer?.running && ctx.timer.mode === 'focus') return say('focusOn', { left: `${Math.ceil((ctx.timer.left || 0) / 60)} min` });
          const mins = Math.max(1, Math.min(180, +g || ctx.pomo || 25));
          return say('focus', { m: mins }, { act: { k: 'focus', min: mins } });
        }
        case 'stop': return say('stop', {}, { act: { k: 'stop' } });
        case 'break': return say('breakT', {}, { act: { k: 'go', p: 'break' } });
        case 'quiz': {
          const cards = (ctx.cards || []).filter(c => c.q && c.a);
          if (!cards.length) return say('quizNone');
          const due = cards.filter(c => !c.due || c.due <= (ctx.today || '9999')), pool = due.length ? due : cards, c = pool[Math.floor(rand() * pool.length) % pool.length];
          return say('quizQ', { q: c.q }, { pending: { k: 'quiz', id: c.id, q: c.q, a: c.a } });
        }
        case 'card': { const q = (m[1] || m[3]).trim(), a = (m[2] || m[4]).trim(); return say('card', { q, a }, { act: { k: 'addCard', q, a }, face: 'grin' }); }
        case 'explain': {
          const q = g.replace(/[?.!]+$/, '').trim(), hit = lookup(q, ctx);
          if (!hit) return say('notFound', { q });
          return hit.from === 'card' ? say('foundCard', { text: hit.text }) : say('found', { from: `“${hit.from}”`, text: hit.text });
        }
        case 'remember': return say('remember', { t: g.trim() }, { act: { k: 'remember', t: g.trim() } });
        case 'recall': {
          const mem = (ctx.mem || []).slice(-4).map(x => `“${x.t}”`);
          return mem.length ? say('recall', { list: mem.join(', ') }) : say('recallNone');
        }
        case 'forgetAll': return say('forgetAll', {}, { act: { k: 'forget', all: true }, face: 'glitch' });
        case 'forget': {
          const hit = (ctx.mem || []).find(x => similar(x.t, g) >= .5 || norm(x.t).includes(norm(g)));
          return hit ? say('forget', {}, { act: { k: 'forget', t: hit.t }, face: 'glitch' }) : say('forgetNone');
        }
        case 'progress': return say('progress', { streak: ctx.streak || 0, s: ctx.streak === 1 ? '' : 's', today: ctx.todayMin || 0, goal: ctx.goal || 30, level: ctx.level || 1, pts: ctx.pts || 0 });
        case 'open': {
          const p = pageOf(g.toLowerCase().replace(/^(?:the|my|halaman) /, '').replace(/ (?:page|halaman)$/, ''));
          if (!p) return say('openBad');
          if (p === '@desk' || p === '@mainframe') return say('desk', {}, { act: { k: 'desk', tab: p === '@mainframe' ? 'mainframe' : 'jobs' } });
          return say('open', { p: g }, { act: { k: 'go', p } });
        }
        case 'music': return say('music', {}, { act: { k: 'music' }, face: 'dance' });
        case 'dance': return say('dance', {}, { act: { k: 'dance' }, face: 'dance' });
        case 'sleep': return say('sleep', {}, { act: { k: 'sleep' } });
        case 'wake': return say('wake', {}, { act: { k: 'wake' } });
        case 'desk': return say('desk', {}, { act: { k: 'desk', tab: /stick|stiker/i.test(s) ? 'stickers' : /diar|journal|jurnal|harian/i.test(s) ? 'diary' : 'jobs' } });
        case 'jobs': return say('jobs', { list: (ctx.jobs || []).map(j => `${j.done ? '✓' : '·'} ${j[lang] || j.en}`).join('; ') || '—' }, { act: { k: 'desk', tab: 'jobs' } });
        case 'tired': return say('tired');
        case 'motivate': return say('motivate', {}, { face: 'grin' });
        case 'thanks': return say('thanks', {}, { face: 'grin' });
        case 'love': return say('love', {}, { face: 'grin', act: { k: 'heart' } });
        case 'rude': return say('rude', {}, { face: 'glitch' });
        case 'joke': return say('joke', {}, { face: 'grin' });
        case 'modcheck': return say('modcheck', { n: (ctx.checks || 0) + 1 }, { act: { k: 'modcheck' } });
        case 'intro': return say('intro', {}, { act: { k: 'intro', v: g ? g.toLowerCase().replace('upclose', 'up-close') : '' } });
        case 'colour': return say('colour', {}, { act: { k: 'colour', v: COLOURS[g.toLowerCase()] || 'night' }, face: 'glitch' });
        case 'lang': {
          const v = /indo|bahasa(?! inggris)/i.test(g) ? 'id' : /auto|otomatis/i.test(g) ? 'auto' : 'en', out = v === 'auto' ? lang : v;
          return { text: fill(pick(v === 'auto' ? L.langAuto : T[out].lang)), lang: out, act: { k: 'lang', v } };
        }
        case 'callme': { const n = g.trim().replace(/[.!]+$/, '').slice(0, 24); return say('nick', { n }, { act: { k: 'nick', v: n }, face: 'grin' }); }
        case 'bye': return say('bye');
        case 'yes': return say('yes');
      }
    }
    return say('what', {}, { face: 'glitch' });
  }

  const api = { reply, line, detect, strip, similar, lookup, norm, T, NAMES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CapriMind = api;
})(typeof window !== 'undefined' ? window : globalThis);
