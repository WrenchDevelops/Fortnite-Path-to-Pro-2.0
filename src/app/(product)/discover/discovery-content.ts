import { siteAsset } from '../../../lib/site-assets';

// Results and event links from the original Path to Pro front page.
// https://www.fortnitepathtopro.com/
/** Fortnite Tracker regional PR (indexed Nov 28, 2026). Not Epic's separate official PR. */
export const trioShowcaseRoster = [
  { name: 'Deckzee', role: 'IGL', region: 'EU', prLabel: '113K+', src: siteAsset('/creators/deckzee.png') },
  { name: 'Higgs', role: 'Fragger', region: 'NAC', prLabel: '214K+', src: siteAsset('/discover/higgs.webp') },
  { name: 'KalGamer', role: 'Fragger', region: 'ME', prLabel: '152K+', src: siteAsset('/discover/kal.webp') },
  { name: 'OliverOG', role: 'Support', region: 'NAC', prLabel: '67K+', src: siteAsset('/discover/oliverog.webp') },
  { name: 'Blake', role: 'Fragger', region: 'NAC', prLabel: '33K+', src: siteAsset('/discover/blake.webp') },
] as const;

export const coachedPlayers = [
  { name: 'Higgs', portrait: 'higgs', placement: '3x 2nd', event: 'FNCS', profile: 'https://x.com/HiggsFortnite' },
  { name: 'KalGamer', portrait: 'kal', placement: '4x winner', event: 'Duo FNCS', profile: 'https://x.com/realKalgamer710' },
  { name: 'OliverOG', portrait: 'oliverog', placement: '11th', event: 'Duo FNCS', profile: 'https://x.com/OliverOG' },
  { name: 'Blake', portrait: 'blake', placement: '3rd', event: 'Trio FNCS', profile: 'https://x.com/blakeps' },
] as const;

/** Fortnite Tracker event leaderboards / prize tables (verified Dec 2026). */
export const deckzeeResults = [
  { event: 'Reload Elite Series Finals (EU)', placement: '10th', prize: 1500, image: '11.jpg', leaderboard: 'epicgames_S41_ReloadEliteSeries4Final_EU?window=S41_ReloadEliteSeries4Final_EU&page=0#10' },
  { event: 'Trios Cash Cup (EU)', placement: '5th', prize: 300, image: '12.jpg', leaderboard: 'epicgames_S43_TriosCashCup_EU?window=S43_TriosCashCup_Event1_EU&page=0#5' },
  { event: 'Trios Cash Cup (ME)', placement: '2nd', prize: 250, image: '13.jpg', leaderboard: 'epicgames_S43_TriosCashCup_ME?window=S43_TriosCashCup_Event2_ME&page=0#2' },
  { event: 'NVIDIA Cup', placement: '2nd', prize: 3000, image: '1.jpg', leaderboard: 'epicgames_S39_NvidiaCup_EU?window=S39_NvidiaCup_EU&page=0#2' },
  { event: 'Solo Series Finals', placement: '8th', prize: 4000, image: '2.jpg', leaderboard: 'epicgames_S39_SoloSeriesCupFinal_EU?window=S39_SoloSeriesCupFinal_Day1_EU&sm=S39_SoloSeriesCupFinal_CumulativeLeaderboardDef&page=0#8' },
  { event: 'FNCS Major 1 Grand Finals', placement: '14th', prize: 5000, image: '3.png', leaderboard: 'epicgames_S28_FNCS_Major1_GrandFinals_EU?window=S28_FNCS_Major1_GrandFinalDay2_EU&sm=S28_FNCS_Major1_GrandFinalDay2_CumulativeLeaderboardDef&page=0#14' },
  { event: 'FNCS Major 2 Grand Finals', placement: '17th', prize: 4000, image: '4.png', leaderboard: 'epicgames_S29_FNCS_Major2_GrandFinals_EU?window=S29_FNCS_Major2_GrandFinalDay2_EU&sm=S29_FNCS_Major2_GrandFinalDay2_CumulativeLeaderboardDef&page=0#17' },
  { event: 'FNCS Major 3 Grand Finals', placement: '27th', prize: 2500, image: '5.png', leaderboard: 'epicgames_S30_FNCS_Major3_GrandFinals_EU?window=S30_FNCS_Major3_GrandFinalDay2_EU&sm=S30_FNCS_Major3_GrandFinalDay2_CumulativeLeaderboardDef&page=0#27' },
  { event: 'FNCS Major 3 Grand Finals', placement: '30th', prize: 3000, image: '6.png', leaderboard: 'epicgames_S25_FNCS_Major3_GrandFinals_EU?window=S25_FNCS_Major3_GrandFinals_EU_Day1&sm=S25FNCS_GrandFinalsFloatingLeaderboardDef&page=0#30' },
  { event: 'FNCS Division 1 Finals', placement: '4th', prize: 1650, image: '7.png', leaderboard: 'epicgames_S37_FNCSDivisionalCup_Division1_EU?window=S37_FNCSDivisionalCup_Division1_Week3Final_EU&page=0#4' },
  { event: 'FNCS Divisional Cup Finals', placement: '9th', prize: 1200, image: '8.jpg', leaderboard: 'epicgames_S33_FNCSDivisionalCup_Division1_EU?window=S33_FNCSDivisionalCup_Division1_Week5Final_EU&page=0#9' },
  { event: 'FNCS Showdown', placement: '2nd', prize: 1000, image: '9.png', leaderboard: 'epicgames_S35_FNSCShowdown_EU?window=S35_FNCSShowdown_Event3Round2_EU&page=0#2' },
  { event: 'FNCS Showdown', placement: '5th', prize: 300, image: '10.png', leaderboard: 'epicgames_S35_FNSCShowdown_EU?window=S35_FNCSShowdown_Event2Round2_EU&page=0#5' },
] as const;

export const progression = {
  // Adapted from Deckzee's original course pages on fortnitepathtopro.com.
  beginner: { range: '0-1K PR', detail: 'I break down the most important lessons in competitive Fortnite in terms you can understand. I\'ll show you what to practise, how to approach fights, and what to do from offspawn to endgame in solos and duos.' },
  intermediate: { range: '1-10K PR', detail: 'I take strategies pros use and show you how to put them into practice. We\'ll use real tournament gameplay to break down when to fight, how to rotate, and how to play different layers in endgame.' },
  advanced: { range: '10-50K PR', detail: 'I share what I\'ve learned from competing and walk you through the game plan I use myself. You\'ll see what I\'m thinking from the start of a solo match to the end, and what I pay attention to in high-Elo fights.' },
} as const;

// Adapted from Deckzee's introduction at https://masterclass.fortnitepathtopro.com/.
export const introduction = [
  'I built Path to Pro to help players take competitive Fortnite seriously. I\'ve been through every level of the game, from learning how to practise to competing in FNCS Grand Finals. Getting there took years of hard work, discipline, and consistency.',
  'Going pro takes dedication. I want to share what I\'ve learned along the way and help you focus on what matters at your level. With Path to Pro 2.0, you can also find people to compete and improve with.',
] as const;

export const trioRoles = {
  IGL: 'The in-game leader calls rotations, picks fights, and keeps the team on the same plan.',
  Fragger: 'The fragger applies pressure and turns openings into eliminations.',
  Support: 'The support tracks resources, covers teammates, and helps the trio reset.',
} as const;

export const vouches = [
  {
    name: 'DiegoPlayz',
    role: 'FNCS Grand Finalist',
    href: 'https://x.com/DiegoPlayzfn',
    src: siteAsset('/discover/vouches/diego.jpg'),
    quote: 'Best coach I have ever worked with, it truly felt like my skill tripled just within weeks of coaching.',
    detail: 'Deckzee coached Diego in the Solo Series tournaments and also live coached him and his team to qualify to the Grand Finals.',
  },
  {
    name: 'Rabbit',
    role: 'Fortnite Player',
    href: 'https://x.com/rabbitfn',
    src: siteAsset('/discover/vouches/rabbit.jpg'),
    quote: 'Tier 1 coach of the game.',
    detail: 'Whenever I need to improve in some aspect of the game, I ask Deckzee for help because I know he has the solution and the experience.',
  },
  {
    name: 'NoahWPlays',
    role: 'Fortnite Pro & Creator',
    href: 'https://x.com/NoahWPlays',
    src: siteAsset('/discover/vouches/noah.jpg'),
    quote: 'Deckzee knows what he is doing.',
    detail: 'Deckzee is a very experienced player and has shown he can place well even on other regions. That alone shows he knows the game at a high level.',
  },
  {
    name: 'OliverOG',
    role: 'FNCS Grand Finalist',
    href: 'https://x.com/oliverog',
    src: siteAsset('/discover/oliverog.webp'),
    quote: 'Learned so much in such a short time period. He set us up perfectly for Grand-Finals.',
    detail: 'Deckzee coached OliverOG and his trio for a whole season preparing for FNCS and they qualified in their first game.',
  },
] as const;

export const masterclassQuestions = [
  { question: 'What makes these Masterclasses different from others?', answer: 'Deckzee brings professional competitive experience to each masterclass, with regular meta updates and access to a private community of similarly skilled players.' },
  { question: "What if I don't think the Masterclass is useful?", answer: 'You can cancel your subscription at any time, and feedback is always encouraged. The Fighting Masterclass is a non-refundable, one-time purchase.' },
  { question: 'Will each Masterclass get updated?', answer: 'All masterclasses except the Fighting Masterclass receive updates following significant meta, seasonal, and gameplay changes.' },
  { question: "Can I buy the Advanced Masterclass even if I don't have 10K PR?", answer: 'Each masterclass is designed for a specific PR range. Higher-level content may be less effective for less experienced players.' },
  { question: 'What is different between each Masterclass?', answer: 'Each masterclass covers the decision-making priorities, tournament strategies, and common mistakes relevant to its skill level. The Fighting Masterclass focuses exclusively on fighting skills.' },
  { question: 'What happens after this season?', answer: 'Subscription masterclasses are updated to reflect the next season\'s meta.' },
  { question: 'Will you add more content?', answer: 'Deckzee continually adds relevant content and welcomes suggestions from the community. The Fighting Masterclass is an exception.' },
] as const;
