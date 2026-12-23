import {
  GENERATED_ASSETS,
  type BirthdaySongConfig,
  type CountdownConfig,
  type CreatorNotesConfig,
  type DiaryChapterConfig,
  type DiaryData,
  type FinaleConfig,
  type MascotConfig,
  type PhotoItem,
  type PosterItem,
  type ShinchanMomentConfig,
  type SoundtrackConfig,
} from '../types/diary';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function svgCardDataUrl(title: string, subtitle: string, bg: string, accent: string, motif: 'moon' | 'ticket' | 'flower' | 'note' | 'umbrella' | 'cassette'): string {
  const safeTitle = escapeXml(title);
  const safeSubtitle = escapeXml(subtitle);
  const motifSvg = {
    moon: `<circle cx="240" cy="145" r="46" fill="${accent}" opacity="0.28"/><path d="M250 108a38 38 0 1 0 28 63 32 32 0 1 1-28-63z" fill="${accent}" stroke="#3A2A24" stroke-width="2"/><circle cx="195" cy="128" r="2.6" fill="#3A2A24"/><circle cx="292" cy="118" r="2.2" fill="#3A2A24"/><circle cx="282" cy="176" r="2.8" fill="#3A2A24"/>`,
    ticket: `<rect x="135" y="108" width="210" height="82" rx="8" fill="#FBF6ED" stroke="#3A2A24" stroke-width="2" stroke-dasharray="6 5"/><circle cx="135" cy="149" r="11" fill="${bg}" stroke="#3A2A24" stroke-width="2"/><circle cx="345" cy="149" r="11" fill="${bg}" stroke="#3A2A24" stroke-width="2"/><path d="M196 108v82" stroke="#3A2A24" stroke-width="1.4" stroke-dasharray="4 4"/><text x="270" y="156" text-anchor="middle" font-family="Georgia,serif" font-size="18" fill="#3A2A24">two seats</text>`,
    flower: `<path d="M240 200c0-38 2-62 0-92" stroke="#5E7459" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="222" cy="168" rx="18" ry="8" transform="rotate(-24 222 168)" fill="#8FA68A" stroke="#3A2A24" stroke-width="1.5"/><ellipse cx="258" cy="158" rx="18" ry="8" transform="rotate(24 258 158)" fill="#8FA68A" stroke="#3A2A24" stroke-width="1.5"/><g transform="translate(240 105)"><ellipse cx="0" cy="-18" rx="9" ry="15" fill="${accent}" stroke="#3A2A24" stroke-width="1.4"/><ellipse cx="17" cy="-5" rx="9" ry="15" transform="rotate(72 17 -5)" fill="${accent}" stroke="#3A2A24" stroke-width="1.4"/><ellipse cx="10" cy="15" rx="9" ry="15" transform="rotate(144 10 15)" fill="${accent}" stroke="#3A2A24" stroke-width="1.4"/><ellipse cx="-10" cy="15" rx="9" ry="15" transform="rotate(-144 -10 15)" fill="${accent}" stroke="#3A2A24" stroke-width="1.4"/><ellipse cx="-17" cy="-5" rx="9" ry="15" transform="rotate(-72 -17 -5)" fill="${accent}" stroke="#3A2A24" stroke-width="1.4"/><circle r="8" fill="#E3B04B" stroke="#3A2A24" stroke-width="1.4"/></g>`,
    note: `<rect x="165" y="96" width="150" height="112" rx="10" fill="#FDF8EF" stroke="#3A2A24" stroke-width="1.8" transform="rotate(-3 240 152)"/><path d="M188 128h104M188 150h92M188 172h76" stroke="#3A2A24" stroke-width="1.5" stroke-linecap="round" opacity="0.55" transform="rotate(-3 240 152)"/><rect x="212" y="84" width="56" height="18" fill="${accent}" opacity="0.72" transform="rotate(4 240 93)"/>`,
    umbrella: `<path d="M170 156c10-44 130-44 140 0z" fill="${accent}" stroke="#3A2A24" stroke-width="2"/><path d="M240 120v68c0 12 18 12 18 2" fill="none" stroke="#3A2A24" stroke-width="2.4" stroke-linecap="round"/><path d="M182 104l-4 14M212 92l-3 12M272 95l-3 13M302 108l-4 13" stroke="#5E7459" stroke-width="2" stroke-linecap="round" opacity="0.7"/>`,
    cassette: `<rect x="148" y="102" width="184" height="106" rx="12" fill="#EBDDC6" stroke="#3A2A24" stroke-width="2"/><rect x="168" y="118" width="144" height="44" rx="5" fill="#FBF6ED" stroke="#3A2A24" stroke-width="1.4"/><circle cx="206" cy="140" r="13" fill="#FDF8EF" stroke="#3A2A24" stroke-width="1.8"/><circle cx="274" cy="140" r="13" fill="#FDF8EF" stroke="#3A2A24" stroke-width="1.8"/><path d="M219 140h42" stroke="#3A2A24" stroke-width="3"/><rect x="180" y="182" width="120" height="26" rx="3" fill="${accent}" opacity="0.4" stroke="#3A2A24" stroke-width="1.3"/>`,
  }[motif];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 340">
    <rect width="480" height="340" fill="${bg}"/>
    <rect x="18" y="18" width="444" height="304" rx="14" fill="none" stroke="#3A2A24" stroke-opacity="0.18" stroke-width="1.6" stroke-dasharray="6 6"/>
    ${motifSvg}
    <text x="240" y="256" text-anchor="middle" font-family="Georgia,serif" font-size="24" font-weight="600" fill="#3A2A24">${safeTitle}</text>
    <text x="240" y="284" text-anchor="middle" font-family="monospace" font-size="13" letter-spacing="2" fill="#634F47">${safeSubtitle}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_PHOTOS: PhotoItem[] = [
  {
    id: 'ph-1',
    url: GENERATED_ASSETS.polaroidChai,
    caption: 'baarish wali pehli chai — adrak zyada, baatein non-stop',
  },
  {
    id: 'ph-2',
    url: GENERATED_ASSETS.polaroidRooftop,
    caption: 'terrace pe string lights aur tumhare paper planes',
  },
  {
    id: 'ph-3',
    url: GENERATED_ASSETS.heroCouple,
    caption: 'vo shaam jab duniya thodi dheemi ho gayi thi',
  },
  {
    id: 'ph-4',
    url: svgCardDataUrl('Late Auto Ride', 'marine drive · 11:42 pm', '#EFE5D5', '#D98E9B', 'moon'),
    caption: 'hawa mein baal aur humare worst singing duets',
  },
  {
    id: 'ph-5',
    url: svgCardDataUrl('One Umbrella', 'sunday bookshop · 4 pm', '#E7EDE5', '#8FA68A', 'umbrella'),
    caption: 'bheegte hue ghar tak — phir bhi hasna band nahi hua',
  },
  {
    id: 'ph-6',
    url: svgCardDataUrl('First Movie Stub', 'row f · seats 7 & 8', '#F4E4E6', '#C4694A', 'ticket'),
    caption: 'ticket sambhaal ke rakhi hai, popcorn khatam ho gaya tha',
  },
  {
    id: 'ph-7',
    url: svgCardDataUrl('Pressed Between Pages', 'page 114 of your novel', '#F2EAD9', '#D98E9B', 'flower'),
    caption: 'jo phool tumne chupke se meri diary mein rakha tha',
  },
  {
    id: 'ph-8',
    url: svgCardDataUrl('Midnight Playlist', 'side a · for your walk home', '#E8E2D4', '#E3B04B', 'cassette'),
    caption: 'ek earphone tumhara, ek mera — perfect balance',
  },
];

export const SAMPLE_POSTERS: PosterItem[] = [
  {
    id: 'po-1',
    url: GENERATED_ASSETS.waxEnvelope,
    caption: 'jo khat kabhi bhejne ka waqt nahi mila, aaj yehi hain',
  },
  {
    id: 'po-2',
    url: svgCardDataUrl('Official Chai Certificate', 'best partner in crime · awarded forever', '#F0E6D2', '#E3B04B', 'note'),
    caption: 'certified best adrak chai judge (mere haath ki bhi!)',
  },
  {
    id: 'po-3',
    url: GENERATED_ASSETS.driedFlowerCorner,
    caption: 'har ek pressed leaf ke peeche ek poori kahani hai',
  },
  {
    id: 'po-4',
    url: svgCardDataUrl('Two Seats Saved', 'every monsoon · every birthday', '#E5ECE3', '#C4694A', 'ticket'),
    caption: 'aage ke saare weekends ke liye advance booking',
  },
];

export const DEFAULT_MASCOT_CONFIG: MascotConfig = {
  enabled: true,
  name: 'Shin-chan',
  size: 'medium',
  position: 'bottom-right',
  showBubbles: true,
  allowSilence: true,
  expressions: {},
  messages: {
    countdown: 'Zzz… birthday aane mein bas thoda waqt hai.',
    countdownDone: 'Arre uth gaya!! Happy Birthday!!',
    envelopeOpen: 'Ooh! Kya nikla iske andar?!',
    wrongPin: 'Huh? Ek digit idhar-udhar ho gaya shayad!',
    correctPin: 'Yayy!! Clasp khul gaya — welcome inside!',
    memorySection: 'Yeh wali yaad mere dil ke sabse kareeb hai.',
    quizStart: 'Hmm… soch ke batao, full marks chahiye!',
    quizCorrect: 'BINGO!! Smarty pants!',
    quizWrong: 'Hehe koi na — ek extra hug pending!',
    gameComplete: 'Waah!! Poora jeet liya, party time!',
    musicPlay: 'Headphones on! Awaaz badhao aur bas suno.',
    personalLetter: 'Thoda emotional ho gaya main… aaram se padhna.',
    cakeCutting: 'HAPPY BIRTHDAY!! Cake kaato, main crackers phodunga!',
  },
  idleMessages: [
    'Har page pe kuch chhota sa secret chhupa hai.',
    'Dheere-dheere scroll karo, jaldi kis baat ki hai.',
    'आज सिर्फ तुम्हारा दिन है!',
    'Psst… tap me whenever you want a smile.',
  ].join('\n'),
};

export const DEFAULT_COUNTDOWN_CONFIG: CountdownConfig = {
  enabled: false,
  openDate: '2026-12-25',
  openTime: '00:00',
  timezone: 'Asia/Kolkata',
  manualOverride: 'auto',
  countdownChatEnabled: true,
  heading: 'Something special is waiting for you',
  topQuote: 'Good things take time — and the sweetest surprises are worth counting every heartbeat for.',
  bottomQuote: 'Stay here with Shin-chan for a little while. The moment the clock strikes zero, this diary opens just for you.',
  showTopQuote: true,
  showBottomQuote: true,
  theme: 'paper',
  backgroundPhotoUrl: null,
  showBackgroundPhoto: false,
  gallery: [],
  showGallery: true,
};

export const DEFAULT_SOUNDTRACK_CONFIG: SoundtrackConfig = {
  enabled: true,
  source: 'builtin',
  customUrl: null,
  customName: '',
  volume: 0.72,
  loop: true,
};

export const DEFAULT_BIRTHDAY_SONG_CONFIG: BirthdaySongConfig = {
  enabled: false,
  url: null,
  name: '',
  volume: 0.85,
};

export const DEFAULT_FINALE_CONFIG: FinaleConfig = {
  videoEnabled: true,
  videoSource: 'builtin',
  youtubeUrl: '',
  videoTitle: 'A birthday song just for you',
  videoCaption: 'Turn up the sound and let Shin-chan sing before we bring out the cake.',
  micEnabled: true,
  defaultVolume: 0.85,
  cakeFlavor: 'strawberry',
  cakeTopping: 'strawberries',
  candleCount: 5,
  cakeBannerText: 'Happy Birthday',
  finaleHeading: 'Happy Birthday, my favourite person',
  finaleMessage:
    'May this new year bring you soft mornings, louder laughter, spontaneous chai dates, and every quiet dream you have been carrying in your heart.',
  surprisePhotoUrl: null,
  surprisePhotoCaption: 'A tiny extra memory saved for the very last page.',
  surpriseLetter:
    'If I could bottle one feeling forever, it would be watching your face light up over the smallest things. Thank you for being my calm, my chaos, and my favourite person to celebrate.',
  birthdaySong: DEFAULT_BIRTHDAY_SONG_CONFIG,
};

export const SAMPLE_DIARY_DATA: DiaryData = {
  herName: 'Ananya',
  yourName: 'Kabir',
  herBirthday: '2026-12-21',
  togetherDate: '2023-08-14',
  pinLength: 4,
  pin: '1408',
  hint1: 'vo date jab hum pehli baar "officially" hum ban gaye (DDMM)',
  hint2: '14 August! bheegti shaam, cutting chai, aur tumhari hansti aankhein — try 1408',
  photos: SAMPLE_PHOTOS,
  posters: SAMPLE_POSTERS,
  notes: [
    'tumhari woh chhoti si "haan ji" jab tum thoda sharmati ho — instant serotonin.',
    'baarish shuru hote hi sabse pehle tumhe message karne ka man karta hai.',
    'tum kisi bhi boring Sunday ko ek warm cozy film mein badal deti ho.',
    'jab tum chhoti cheezon ke liye thank you kehti ho, mujhe aur zyada pyaar aa jaata hai.',
    'humari 2 baje wali serious-to-silly philosophy calls are my favorite hobby.',
    'tumhari hasi sunke meri saari thakaan literally 3 second mein gayab ho jaati hai.',
    'har photo mein tum background se zyada achhi lagti ho, kasam se.',
    'tumne mujhe sikha diya ki ghar koi jagah nahi, ek insaan hota hai.',
  ],
  promises: [
    { id: 'pr-1', text: 'har baarish mein garam chai aur bina maange ek extra biscuit milega.' },
    { id: 'pr-2', text: 'ladai chahe jitni bhi silly ho, sone se pehle "sorry, idhar aao" zaroor hoga.' },
    { id: 'pr-3', text: 'tumhari har chhoti victory pe double celebration aur full hype crew rahunga.' },
    { id: 'pr-4', text: 'budhaape mein bhi terrace pe baithke yehi diary wapas padhenge.' },
  ],
  quiz: [
    {
      id: 'qz-1',
      question: 'Humari pehli lambi baat kis cheez ke baare mein thi?',
      options: ['Favourite monsoon chai spot', 'Boring college assignment', 'Cats vs Dogs debate', 'Kaun zyada late aata hai'],
      correctIndex: 0,
      rightLine: 'Sahi pakda! Us din chai thandi ho gayi thi par baat nahi ruki.',
      wrongLine: 'Arre nahi! Par sach batao, late toh hum dono hi aate hain.',
    },
    {
      id: 'qz-2',
      question: 'Mere phone mein tumhara sabse zyada repeat hone wala dialogue?',
      options: ['Bas 5 minute mein nikal rahi hoon', 'Kuch bhi mangwa lo', 'Ek aur photo le lo please', 'Aaj pakka jaldi soungi'],
      correctIndex: 1,
      rightLine: '"Kuch bhi mangwa lo" = 20 minute negotiation aur phir wahi pasta!',
      wrongLine: 'Close tha! Waise yeh saare dialogues equally iconic hain.',
    },
    {
      id: 'qz-3',
      question: 'Agar hum dono ko ek random Sunday free mile, pehla plan kya hota hai?',
      options: ['Fancy mall hopping', 'Quiet cafe + walk + bookstore', '5-hour nap marathon', 'Road trip bina map ke'],
      correctIndex: 1,
      rightLine: 'Hundred percent! Aur end mein tum ek extra book leke hi niklogi.',
      wrongLine: 'Accha option tha, par humare heart ko woh cafe + walk hi chahiye.',
    },
    {
      id: 'qz-4',
      question: 'Sabse pehle kaun sorry bolta hai jab chhoti nok-jhok hoti hai?',
      options: ['Main (obviously)', 'Tum (bina bole haske)', 'Chai wala beech mein', 'Dono memes bhejke settle karte hain'],
      correctIndex: 3,
      rightLine: 'Ek reel bhejna = official peace treaty! Works every time.',
      wrongLine: 'Jhooth mat bolo, ek cute reel bhejte hi dono pighal jaate hain.',
    },
    {
      id: 'qz-5',
      question: 'Meri sabse badi weakness kya hai?',
      options: ['Extra crispy samosa', 'Tumhari puppy-eyes look', 'Late night Maggi', 'Saare options ek saath'],
      correctIndex: 3,
      rightLine: 'Guilty as charged! Especially puppy eyes + Maggi combo.',
      wrongLine: 'Adhoora jawab! Sach yeh hai ki saare hi mujhe instant melt kar dete hain.',
    },
    {
      id: 'qz-6',
      question: 'Is birthday ka official verdict kya hai?',
      options: ['Thoda aur cute ho jao', 'Best insaan of the decade', 'Party due hai boss', 'Saare sach hain ji'],
      correctIndex: 3,
      rightLine: 'Full marks! Happy Birthday, meri favourite kahani.',
      wrongLine: 'Galat answer bhi pyaara tha, par sahi jawab tha: saare sach hain ji!',
    },
  ],
  letter: `My dearest Ananya,

Aaj main soch raha tha ki kaise kuch log zindagi mein shor machake nahi aate — woh bas chupke se ek kitaab ke beech rakhe phool ki tarah reh jaate hain, aur ek din pata chalta hai ki har page unki khushboo se bhar gaya hai.

Tum mere liye bilkul wahi ho. Tumhari chhoti-chhoti aadatein, har baat pe "ek minute ruko", gaano ke galat lyrics poore confidence ke saath gaana, aur sabse zyada — mera haath pakadke bina kuch kahe sab theek kar dena.

Thank you mere chaotic dino ko soft banane ke liye. Thank you un sabhi shaamon ke liye jab humne bina wajah itna hasa ki pet dard ho gaya. Aane wala saal tumhare liye dher saari chai, achhi neend, naye safar, aur woh har cheez leke aaye jiska tumne chupke se sapna dekha hai.

Happy Birthday, jaan. Main hamesha yahin hoon — tumhara sabse bada cheerleader, sabse average photographer, aur hamesha tumhara.`,
  ps: 'P.S. Cake ka sabse bada slice tumhara hai. Aur haan, aaj no calorie counting — mere order se.',
  voiceNote: {
    enabled: true,
    url: null,
    name: '',
    durationSec: 0,
  },
  music: 'musicbox',
  soundtrack: DEFAULT_SOUNDTRACK_CONFIG,
  mascot: DEFAULT_MASCOT_CONFIG,
  countdown: DEFAULT_COUNTDOWN_CONFIG,
  finale: DEFAULT_FINALE_CONFIG,
  chapters: [
    {
      key: 'opening',
      number: '01',
      title: 'Where It All Begins',
      intro: 'A quiet little page pressed flat just for your birthday.',
    },
    {
      key: 'memories',
      number: '02',
      title: 'Little Things, Beautiful Memories',
      intro: 'Polaroids, late chai, and the moments I keep replaying.',
    },
    {
      key: 'games',
      number: '03',
      title: 'Our Little Adventures',
      intro: 'A few playful keepsakes tucked between the diary leaves.',
    },
    {
      key: 'promises',
      number: '04',
      title: 'Moments Worth Keeping',
      intro: 'Small, steady promises written in ink so they stay.',
    },
    {
      key: 'letter',
      number: '05',
      title: 'A Letter From the Heart',
      intro: 'Take your time — no rush, no noise, just honesty.',
    },
    {
      key: 'celebration',
      number: '06',
      title: 'The Birthday Celebration',
      intro: 'Warm lights, a song, candles, and your first slice.',
    },
  ],
  creatorNotes: {
    internalSummary: '',
    privateNotes: '',
    chapterNotes: {},
  },
  shinchanMoments: [
    {
      id: 'welcomePermission',
      enabled: true,
      label: 'Opening surprise invitation',
      placement: 'Right after opening the diary cover',
      pose: 'happy',
      lines: [
        'Oii!! Before we begin…',
        'Are you ready for a little birthday surprise made just for you?',
      ],
      typingSpeedMs: 26,
      animation: 'bounce',
      continueLabel: 'Open the diary!',
      autoContinue: false,
      autoContinueDelayMs: 1200,
      yesNo: {
        enabled: true,
        question: 'Ready to peek inside?',
        yesLabel: 'YES, show me!',
        noLabel: 'Hmm, maybe?',
        yesResponse: 'Yayyy! I knew it — chalo, let the birthday story begin!',
        noResponse: 'Hehe nice try! This surprise has been waiting for you all day!',
        dodgeNoButton: true,
      },
    },
    {
      id: 'beforeGames',
      enabled: true,
      label: 'Before mini-games',
      placement: 'After memories & before Window room',
      pose: 'surprised',
      lines: [
        'Oii! Enough looking at old memories!',
        'Let’s play something fun before you turn another page!',
      ],
      typingSpeedMs: 25,
      animation: 'hop',
      continueLabel: 'Let’s play!',
      autoContinue: false,
      autoContinueDelayMs: 1200,
      yesNo: {
        enabled: true,
        question: 'Think you can ace every little game?',
        yesLabel: 'YES, obviously!',
        noLabel: 'I’m nervous…',
        yesResponse: 'That’s the spirit!! Full marks incoming!',
        noResponse: 'Arre koi na — I’m cheering from the corner the whole time!',
        dodgeNoButton: true,
      },
    },
    {
      id: 'beforePromises',
      enabled: true,
      label: 'Before promises',
      placement: 'After quiz/record & before Promises',
      pose: 'idle',
      lines: [
        'Okay… quiet moment now.',
        'There are a few small promises waiting on the next page.',
      ],
      typingSpeedMs: 30,
      animation: 'pop',
      continueLabel: 'Turn to promises',
      autoContinue: false,
      autoContinueDelayMs: 1400,
      yesNo: {
        enabled: false,
        question: 'Ready for the promises?',
        yesLabel: 'Yes',
        noLabel: 'Not yet',
        yesResponse: 'Read them slowly.',
        noResponse: 'Take a breath, then tap continue.',
        dodgeNoButton: false,
      },
    },
    {
      id: 'beforeLetter',
      enabled: false,
      label: 'Before personal letter (optional)',
      placement: 'Between Promises and the sealed letter',
      pose: 'crying',
      lines: [
        'Someone wrote this letter with a very full heart…',
        'I’ll stay quiet while you read it.',
      ],
      typingSpeedMs: 32,
      animation: 'slide',
      continueLabel: 'Open the letter',
      autoContinue: false,
      autoContinueDelayMs: 1500,
      yesNo: {
        enabled: false,
        question: 'Ready to read?',
        yesLabel: 'Open it',
        noLabel: 'Wait a second',
        yesResponse: 'Enjoy every word.',
        noResponse: 'Whenever you’re ready.',
        dodgeNoButton: false,
      },
    },
    {
      id: 'beforeFinale',
      enabled: true,
      label: 'Before birthday celebration',
      placement: 'After the letter & before the birthday song',
      pose: 'celebrating',
      lines: [
        'Wait wait wait!!',
        'Did you think we were done?! It’s almost cake time!!',
      ],
      typingSpeedMs: 24,
      animation: 'bounce',
      continueLabel: 'Start celebration!',
      autoContinue: false,
      autoContinueDelayMs: 1200,
      yesNo: {
        enabled: false,
        question: 'Ready for the birthday finale?',
        yesLabel: 'YES!!',
        noLabel: 'Wait!',
        yesResponse: 'Let’s gooooo!',
        noResponse: 'Too late, confetti is already ready!',
        dodgeNoButton: false,
      },
    },
  ],
};

export const DEFAULT_CHAPTERS: DiaryChapterConfig[] = SAMPLE_DIARY_DATA.chapters ?? [];
export const DEFAULT_CREATOR_NOTES: CreatorNotesConfig = SAMPLE_DIARY_DATA.creatorNotes ?? {
  internalSummary: '',
  privateNotes: '',
  chapterNotes: {},
};
export const DEFAULT_SHINCHAN_MOMENTS: ShinchanMomentConfig[] =
  SAMPLE_DIARY_DATA.shinchanMoments ?? [];
