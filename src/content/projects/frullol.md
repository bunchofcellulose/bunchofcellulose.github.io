---
title: Frullol
description: >-
  Integration bee practice, with integrals matched to your rating and past papers to sit against the clock.
startDate: 2026-12-30
endDate: 2026-12-30
image: '../../assets/projects/frullol/image.png'
site: '../../assets/projects/frullol/site.jpg'
skills:
  - SvelteKit
  - TypeScript
  - KaTeX
  - Tailwind CSS
demoLink: https://frullol.vercel.app
sourceLink: https://github.com/bunchofcellulose/frullol
---
## Overview

Frullol is a site for practising for integration bees. Its integrals are collected from bees at MIT, Berkeley, Cambridge and elsewhere, and I keep adding more. Many of them are also in my [integration workbook](/assets/academics/integration-workbook.pdf).

## Practice

You are shown one integral at a time. Work it out on paper, check the answer, then swipe right if you solved it or left if you failed. The arrow keys do the same on a computer.

Both you and the integrals have ratings, as in chess. The integrals are in order of difficulty: one with *a* easier and *b* harder than it is rated about 1736 + 300 ln(*a*/*b*). Your own rating starts at 1200 and moves fastest over the first ten integrals. After that, most of what you see is new and rated so that you have a 50 to 70% chance of solving it. Integrals you failed come back later.

## Mocks

Past papers can be sat as mocks, with the competition's own time limit where it is known. You can also set a mock by difficulty. When you finish or time runs out, you see the answers and mark yourself.

## Everything else

- **Browse** lists every integral, filtered by rating, source, or whether you have solved it.
- **Tools** beside each integral copy its LaTeX or a link to it, or ask Claude for a solution.
- **Stats** charts your rating and shows how you do at each difficulty.
- **Android widget** puts an integral on the home screen, with a new one every four hours.

There are no accounts. Progress is stored in the browser.
