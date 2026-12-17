<div align="center">

<img src="situs/og.jpg" alt="KINTSUGIA — a byobu painting, its pieces joined in gold" width="100%">

# KINTSUGIA

**One piece each epoch, joined in gold.**

A 24-piece byobu painting, unfinished.
A keeper places one piece each epoch, sealed in gold,
every placement recorded on-chain with a public receipt.

[Site](https://kintsugia.xyz) · [The board](https://kintsugia.xyz/app/) · [Behind](https://kintsugia.xyz/behind/) · [Docs](https://kintsugia.xyz/docs/) · [Contracts](https://kintsugia.xyz/contracts/)

</div>

---

## Status, plainly

| | |
|---|---|
| **Live** | The site at [kintsugia.xyz](https://kintsugia.xyz) — the painting, the board, and the docs. |
| **Testnet** | Receipts are being rehearsed on testnet. A rehearsal is named a rehearsal. |
| **Planned** | Mainnet. Planned is not a date, and it is not a promise. |
| **Not yet** | There is no token yet, and no token contract to copy from this repo. |

If a label matters, it is written where you can see it: *live*, *testnet*, *planned*, or *not yet*. Nothing here is dressed up as more than it is.

## The painting

A byobu is a folding screen. This one holds **24 pieces**.

The outline is there from the start. The rest begins blank. Each epoch, the keeper sets one more piece into the screen, and the seam where it joins is sealed in gold — kintsugi, the repair that does not hide the break.

One piece does not belong. It is in the painting anyway, and it is named for what it is: the **Unfit Piece**. The board does not pretend every piece fits.

The painting is unfinished on purpose. Watching it fill, one epoch at a time, is the whole of it.

## How it works

### 1. The board

The board shows all 24 pieces: which are set, which are still blank, and where the gold seams run. It is the public face of the painting — anyone can look, no wallet needed.

### 2. The epoch

Time here is measured in epochs. In each epoch the keeper takes one action: set the next piece, or let the epoch stay quiet. A quiet epoch is a decision too, and it is recorded as one. Nothing is rushed to fill the screen.

### 3. The receipt

Every placement leaves a **public receipt on-chain**. The receipt is the proof: which piece was set, in which epoch, and that it was sealed. You do not have to take the site's word for it — read the receipt yourself on the explorer.

- Chain: **Robinhood Chain** (chain ID `4663`)
- Explorer: [robinhoodchain.blockscout.com](https://robinhoodchain.blockscout.com)

Receipts are currently rehearsed on **testnet** and labeled as such. Mainnet is planned; until it is live, no receipt should be read as a mainnet record.

### 4. Guess the next piece — free

Before the keeper moves, you can guess which piece comes next.

- Guessing is **free**. No wallet, no stake, no entry fee.
- There is **no prize**. A guess is a reading of the board, not a bet.
- Your score is only a memory of how you read the board.

### 5. Coins at the edge

At the edge of the screen sit **five coins** — a small, slow thank-you for people who stay.

By design, one coin is set aside each day for an address that has held for at least three days and holds at least fifty units, with seventy-two hours to claim it. One coin per address; an unclaimed coin returns to the edge; changing address resets the wait.

Read that as design, not as a live offer: there is no token yet, so there is nothing to hold and no coin to claim today. When this changes, the label on the site will change with it.

### 6. Ask

**Ask** is a letter to the keeper, not a live chat. Write a question; when Ask is open, answers are posted on the site for everyone to read, sealed like everything else here. An answer explains — it does not promise, and it is not financial advice.

## Contracts and testnet proof

What can be checked today is in the open:

- [`artifacts/contracts/`](artifacts/contracts/) — compiled contract artifacts, including `Keeper.sol/` and `Tiruan.sol/` (with `TestCurve.json`).
- [kintsugia.xyz/contracts](https://kintsugia.xyz/contracts/) — the contracts page. A planned address is not an address: only an address written there is ours. If an address is not written there, do not trust it as ours.
- [`situs-tanda.json`](situs-tanda.json) — a checksum manifest (SHA-256) of site files, so what is served can be compared against what is published here.
- Receipts on testnet are labeled **testnet** wherever they appear. Testnet proof proves the mechanism; it does not prove a mainnet launch, a date, or a token.

## Honest labels

- **Guesses are free and prizeless.** Nothing to win, nothing to lose.
- **Coins at the edge are design, not a live reward**, until a token exists and the site says so.
- **Testnet is testnet.** Rehearsal receipts carry no mainnet weight.
- **Planned is planned.** Mainnet has no announced date in this repo.
- **No token yet.** Anyone offering you one in this name today is not us.

## Repository structure

```text
.
├── situs/                  Static site assets (banner, icons, manifest)
│   ├── og.jpg              The banner above
│   └── aset/               Lockup and other artwork
├── src/
│   ├── halaman/            Page templates (home, app, behind, docs, contracts)
│   ├── kata/               The words, per language (en.mjs is the English copy)
│   ├── aset/ · ikon/       Artwork and icons
│   ├── situs.config.mjs    Public site configuration
│   ├── render.mjs          Turns copy and config into pages
│   └── *.js · *.css        Board, motion, and styling
├── artifacts/contracts/    Compiled contract artifacts
├── situs-tanda.json        SHA-256 checksum manifest of site files
└── package.json
```

## Run it locally

This repo is published for reading and verification. It holds the pages, the copy, the artwork, and the contract artifacts — it is not a one-command deploy of the live site, and it does not pretend to be.

To look around:

```bash
git clone https://github.com/kintsugia/kintsugia.git
cd kintsugia
```

Serve the static assets and open them in a browser:

```bash
python3 -m http.server 8000 --directory situs
# then visit http://localhost:8000/og.jpg
```

Start reading with the English copy in [`src/kata/en.mjs`](src/kata/en.mjs) — it is the same wording the site uses, labels included — then the page templates in [`src/halaman/`](src/halaman/) and the public configuration in [`src/situs.config.mjs`](src/situs.config.mjs).

---

<div align="center">

*The painting is unfinished on purpose.*

[kintsugia.xyz](https://kintsugia.xyz)

</div>
