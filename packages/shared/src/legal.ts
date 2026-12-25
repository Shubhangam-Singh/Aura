import identity from './identity.json';

export const LEGAL_DRAFT_NOTICE =
  'DRAFT: needs review by a lawyer, including for India’s Digital Personal Data Protection Act. Not in force.';

export type LegalDoc = { slug: string; title: string; sections: { heading: string; body: string[] }[] };

const app = identity.name;
const contact = identity.supportEmail;

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: 'terms',
    title: 'Terms',
    sections: [
      { heading: 'Who can use it', body: [`${app} is only for people aged 18 or over. You may have one account, and it must be you.`] },
      {
        heading: 'What it does',
        body: [
          `${app} shows you to other people at an event only after you join that event’s room, and only until the time shown.`,
          'A photo check means a reviewer compared your selfie with your profile photos. It does not prove anyone’s identity, age or character. Take care when meeting people.',
        ],
      },
      {
        heading: 'Rules',
        body: [
          'Follow the Community Guidelines. We may remove content, suspend or ban accounts that break them or put people at risk.',
          'Do not copy, record or share other people’s profiles or messages.',
        ],
      },
      { heading: 'Ending your account', body: ['You can delete your account at any time in the Me tab.'] },
      { heading: 'Contact and appeals', body: [`Email ${contact}.`] },
    ],
  },
  {
    slug: 'privacy',
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'What we collect',
        body: [
          'Your email address, date of birth, first name, gender, who you want to see, photos, vibe tags, bio, what you are open to, and your acceptance of these terms.',
          'A selfie for the photo check, deleted within 7 days of the decision.',
          'While you use a room: when you joined, your visibility choices, compliments, matches, messages, blocks and reports.',
          'If you turn notifications on, a push token.',
          'If the app breaks, the type of error and the screen it happened on, with nothing about you.',
          'We do not collect your location, contacts or advertising ID, and there are no ads or third-party trackers.',
        ],
      },
      {
        heading: 'Who sees it',
        body: [
          'People in your room see your photo or aura, first name, age and tags. Your bio, extra photos and intent are shown only after a match.',
          'Your date of birth, gender and preferences are never shown to other people.',
          'Moderators see photos, selfies and reports. They see your date of birth or gender only when a report requires it, and that is logged.',
        ],
      },
      {
        heading: 'How long we keep it',
        body: [
          'The record of who was in a room is deleted about a day after the event. Only totals are kept.',
          'Pending compliments expire 12 hours after the event ends.',
          'If a chat is ended by unmatching or blocking, it is hidden from both people at once, kept on our server for 30 days so it can still be reported, then deleted.',
          'If someone is reported, a copy of the relevant profile and recent messages is kept for up to 180 days, even if an account is deleted. With it we keep a one-way code of both email addresses, so a decision still holds if someone deletes their account and signs up again.',
          'If you are under 18, or your account was under review, suspended or banned, we keep a scrambled form (hash) of your email address so a new account cannot get around it. For under-18s we do not keep the date of birth.',
        ],
      },
      {
        heading: 'Your choices',
        body: [
          'Download your data or delete your account in the Me tab, or on our website. Deleting removes your profile, photos, selfies, room history, compliments and messages at once, apart from what is listed above.',
          `Questions and complaints: ${contact}.`,
        ],
      },
      { heading: 'Service providers', body: ['Data is stored with our database and file hosting provider, and sign-in codes are sent by an email provider. Their names must be listed here before launch.'] },
    ],
  },
  {
    slug: 'guidelines',
    title: 'Community Guidelines',
    sections: [
      { heading: 'Be someone people are glad to meet', body: ['Be kind. A pass is a normal answer. Do not ask why, follow someone, or try to reach them another way.'] },
      {
        heading: 'Never',
        body: [
          'Harass, threaten or pressure anyone.',
          'Send sexual content, or share anyone’s intimate images.',
          'Comment on someone’s body.',
          'Pretend to be someone else, or use photos that are not you.',
          'Sell, advertise, or ask for money.',
          'Use the app if you are under 18.',
        ],
      },
      { heading: 'Meeting up', body: ['Meet in a public spot, tell a friend where you are, and leave whenever you want. In an emergency call 112.'] },
      { heading: 'Report it', body: ['Block or report from any profile, compliment or chat. The other person is never told it was you. Reports are reviewed by a person, within 1 hour during a live event and 24 hours otherwise.'] },
    ],
  },
  {
    slug: 'child-safety',
    title: 'Child Safety Standards',
    sections: [
      { heading: 'Adults only', body: [`${app} is for people aged 18 and over. Sign-up asks for a date of birth, under-18s are blocked, photos are reviewed by a person, and event staff check ID at the door.`] },
      {
        heading: 'Zero tolerance',
        body: [
          'Child sexual abuse and exploitation, including any material that depicts it, is banned. Accounts involved are removed and the matter is reported to the appropriate authorities.',
          '“Seems under 18” is an urgent report: the account is hidden from rooms at once while a person reviews it.',
        ],
      },
      { heading: 'Reporting', body: [`Report in the app, or email ${contact}. In India you can also report at cybercrime.gov.in or call 1930.`] },
    ],
  },
];
