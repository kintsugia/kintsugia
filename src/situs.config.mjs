// Facts that never change while the site runs. Mode, ticker, contract address and social links live in one place only:
// the server's config store, edited in the admin page (server/simpan.mjs).
export default {
  name: 'KINTSUGIA',
  url: 'https://kintsugia.xyz',
  chain: 'Robinhood Chain', chainId: 4663,
  explorer: 'https://robinhoodchain.blockscout.com',   // docs.ponsfamily.com/getting-started/wallet-setup, read 16 Dec 2026
  coins: { days: 3, min: 50, hours: 72, max: 5 },     // the rule printed on Behind is the rule the reader uses
};
