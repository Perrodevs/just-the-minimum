# Just the Minimum

**What paying only the minimum on your credit card really costs, bill by bill.**

**[Try it](https://perrodevs.github.io/just-the-minimum/)**

[![You owe $6,610 and you'll pay $17,206. A short pile of bills for what you spent beside a much taller one for interest.](cover.png)](https://perrodevs.github.io/just-the-minimum/)

Enter your balance and APR, and watch the years go by as the money falls into two piles: what you spent, and the interest. Move the slider and the interest pile grows or collapses in front of you.

With the average US balance of $6,610 and a 22.36% APR, paying only the minimum takes 17 years and 8 months and costs $17,206. Paying a steady $190, about the same as the first minimum, takes 4 years and 9 months and costs $10,753.

## Use it

Open [the website](https://perrodevs.github.io/just-the-minimum/), or download this project and open `index.html`. There is nothing to install, and what you type never leaves your browser.

**Make an image** prepares one to share. Your amounts stay hidden unless you choose to show them.

## How it's calculated

- The minimum is the greater of 1% of the balance plus the month's interest, or the card's lowest payment ($40 by default). Many large US issuers use this formula, but not all. Yours is in your card agreement.
- Interest is the APR divided by 12, times the balance. Cards usually work it out daily, so a real statement differs a little.
- It assumes no new purchases, no fees, a fixed APR and every payment on time.
- The starting example uses the [average balance](https://www.fool.com/money/research/credit-card-debt-statistics) reported by TransUnion for Q2 2026 and the [average APR on accounts charged interest](https://www.federalreserve.gov/releases/g19/current/) from the Federal Reserve for Q3 2026.

This is an estimate, not financial advice.

## Development

```sh
npm install
npm test       # checks the math
npm run build  # builds app.js from src/
```

The math is in `src/calc.js`, the money in `src/scene.js` (with [Three.js](https://threejs.org)) and the controls in `src/main.js`. The bills are an invented design.

## License

[MIT](LICENSE). The typeface is Bricolage Grotesque, under the [OFL](OFL.txt). Made by [poshoDEV](https://github.com/Perrodevs).
