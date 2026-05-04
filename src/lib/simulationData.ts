export const FAKE_USERS = [
  "Raju", "Hasan", "Mahfuz", "Sakib", "Rahim", "Karim", "Sonia", "Mim", "Ayesha", "Riyad", "Siyam", 
  "Alex Gamer", "FootballKing99", "CR7_Fan", 
  "John", "Michael", "Emma", "Olivia", "David", "Sarah", "James", "William", "Sophia", "Charlotte", "Liam", "Noah", "Oliver", "Amelia", "Mia", "Ethan", "Lucas", "Alexander", "Henry", "Evelyn", "Harper", "Logan"
];

export const COMMENTS = [
  "{user} apnake dhonnobad like korar jonno 🌹",
  "Subscribed and liked! 🌻",
  "{user} dhonnobad support korar jonno 🌸",
  "{user} sent a rose 🌹",
  "{user} sent 100x hearts ❤️",
  "🔥", "Go go go!", "Win!!!", "RIP", "Let's gooo", 
  "I'm betting on {country}", "{country} all the way!", 
  "Come on {country}", "GG", "GGs", 
  "{country} ❤️", "This mode is crazy", "So fast!"
];

export const AUDIENCE_EVENTS = [
  "Welcome to live! 👋",
  "Like 👍 and Subscribe 🔔",
  "Share the stream! 🚀",
  "Who will win today? 🏆"
];

export function getRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateLiveMessage(countriesInGame: string[]): { user: string, text: string, isSystem?: boolean } {
  const isSystemEvent = Math.random() < 0.04;
  if (isSystemEvent) {
    return { user: "🔴 SYSTEM", text: getRandom(AUDIENCE_EVENTS), isSystem: true };
  }

  const user = getRandom(FAKE_USERS);
  let textTemplate = getRandom(COMMENTS);
  
  if (textTemplate.includes('{country}')) {
    const randomCountry = countriesInGame.length > 0 
      ? getRandom(countriesInGame) 
      : "Brazil";
    textTemplate = textTemplate.replace('{country}', randomCountry);
  }
  
  if (textTemplate.includes('{user}')) {
    // If it's a thank you message, it will be from the system to the user, or user doing an action
    if (textTemplate.includes('dhonnobad')) {
       return { user: "🤖 HOST", text: textTemplate.replace('{user}', user), isSystem: true };
    }
    textTemplate = textTemplate.replace('{user}', user);
    return { user: "🔴 SYSTEM", text: textTemplate, isSystem: true };
  }
  
  return { user, text: textTemplate, isSystem: false };
}
