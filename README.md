# Net Worth (Android)

## Update the app
Replace www/index.html and www/connectors.js in your GitHub repository, then run Actions > Build APK and install the new APK.

## Turn on accounts and cloud sync (free Firebase project)
1. Go to console.firebase.google.com, click Add project, name it, and turn Google Analytics off.
2. Build > Authentication > Get started > Sign-in method > Email/Password > Enable.
3. Build > Realtime Database > Create database (pick a region in Europe) > start in locked mode.
4. Open the Rules tab and paste this, then Publish:

{
  "rules": {
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    }
  }
}

5. Project settings (gear icon) > General > copy the Web API Key.
6. On the Realtime Database page, copy the database URL at the top (https://...firebasedatabase.app).
7. In the app: Settings > Account > paste both values > Save > Create account.
8. Open the verification email and tap the link, then press "I have verified" in the app.

Your holdings, transactions and settings are stored under your own user id and only you can read them.
Exchange API keys and wallet lists stay on the phone and are not uploaded.

## DeFi on Solana wallets
Settings are in Connect > Wallets. Add a free Jupiter API key (portal.jup.ag) to include staked JUP,
native staking, limit orders, DCA, liquidity and perps, and to price tokens such as xStocks.
Kamino positions are read from Kamino's public API on a best-effort basis.
