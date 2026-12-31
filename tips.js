window.MENTAL_TIPS = [
  {
    id: 'add-left-to-right',
    category: '+',
    badge: 'Addition',
    title: 'Left-to-Right Chunking',
    summary: 'Add the largest place values first instead of carrying right-to-left like paper math. Your working memory holds rounded totals effortlessly.',
    exampleProblem: '58 + 37',
    exampleSteps: '58 + 30 = 88 → 88 + 7 = 95',
    cue: 'Default habit for every 2- and 3-digit addition.'
  },
  {
    id: 'add-round-compensate',
    category: '+',
    badge: 'Addition',
    title: 'Round & Compensate',
    summary: 'When a number ends in 7, 8, or 9, jump to the next clean ten or hundred, then subtract the small overshoot.',
    exampleProblem: '64 + 29',
    exampleSteps: '64 + 30 = 94 → 94 − 1 = 93',
    cue: 'Also works cleanly for 98, 199, or 495.'
  },
  {
    id: 'add-bridge-ten',
    category: '+',
    badge: 'Addition',
    title: 'Bridge Through 10',
    summary: 'Split the smaller digit to complete the current ten first, then add whatever remains.',
    exampleProblem: '46 + 8',
    exampleSteps: '46 + 4 = 50 → 50 + 4 = 54',
    cue: 'Eliminates finger-counting on single-digit carries.'
  },
  {
    id: 'sub-complement',
    category: '-',
    badge: 'Subtraction',
    title: 'Count Up to the Target',
    summary: 'Turn subtraction into addition by stepping from the smaller number up to the next clean milestone, then adding the rest.',
    exampleProblem: '83 − 47',
    exampleSteps: '47 → 50 (+3) → 83 (+33) ⇒ 3 + 33 = 36',
    cue: 'Much less error-prone than borrowing across zeros (1003 − 468).'
  },
  {
    id: 'sub-same-shift',
    category: '-',
    badge: 'Subtraction',
    title: 'Constant Difference Shift',
    summary: 'Add or subtract the exact same small offset to both numbers so the number you are subtracting becomes clean.',
    exampleProblem: '74 − 28',
    exampleSteps: 'Add 2 to both → 76 − 30 = 46',
    cue: 'Use whenever the second number ends in 7, 8, or 9.'
  },
  {
    id: 'sub-left-to-right',
    category: '-',
    badge: 'Subtraction',
    title: 'Left-to-Right Peeling',
    summary: 'Subtract hundreds, then tens, then units. If the units require a borrow, drop the tens by 1 and take the 10s complement.',
    exampleProblem: '92 − 37',
    exampleSteps: '92 − 30 = 62 → 62 − 7 = 55',
    cue: 'Keeps the big magnitude clear in your head immediately.'
  },
  {
    id: 'mul-distributive',
    category: '*',
    badge: 'Multiplication',
    title: 'Split & Distribute',
    summary: 'Break one factor into place-value chunks, multiply left-to-right, and accumulate as you go.',
    exampleProblem: '46 × 7',
    exampleSteps: '40 × 7 = 280 → 6 × 7 = 42 → 280 + 42 = 322',
    cue: 'Reliable backbone for any 2×1 or 3×1 multiplication.'
  },
  {
    id: 'mul-double-halve',
    category: '*',
    badge: 'Multiplication',
    title: 'Doubling & Halving',
    summary: 'Halve an even factor and double the other factor repeatedly until one becomes a simple single digit or multiple of 10.',
    exampleProblem: '16 × 35',
    exampleSteps: '8 × 70 = 560 (or 4 × 140 = 560)',
    cue: 'Instant cheat code whenever one number ends in 5 and the other is even.'
  },
  {
    id: 'mul-near-square',
    category: '*',
    badge: 'Multiplication',
    title: 'Symmetric Difference of Squares',
    summary: 'When two numbers sit equally above and below a midpoint m, use (m − d)(m + d) = m² − d².',
    exampleProblem: '27 × 33',
    exampleSteps: 'Midpoint 30, offset 3 → 30² − 3² = 900 − 9 = 891',
    cue: 'Works anytime two numbers have the same parity and sit near a clean square.'
  },
  {
    id: 'mul-by-5-25',
    category: '*',
    badge: 'Multiplication',
    title: 'Multiply by 5, 25, or 9',
    summary: 'Replace awkward multipliers with powers of 10: ×5 is half ×10, ×25 is quarter ×100, and ×9 is ×10 minus the number.',
    exampleProblem: '48 × 25',
    exampleSteps: '48 ÷ 4 = 12 → 12 × 100 = 1200',
    cue: 'For ×9: 34 × 9 = 340 − 34 = 306.'
  },
  {
    id: 'mul-by-11',
    category: '*',
    badge: 'Multiplication',
    title: 'The 11 Sandwich',
    summary: 'For a 2-digit number AB × 11, place A + B in the middle between A and B (carry 1 if A + B ≥ 10).',
    exampleProblem: '57 × 11',
    exampleSteps: '5 | (5 + 7 = 12) | 7 → carry 1 → 627',
    cue: 'For 34 × 11 there is no carry: 3 | 7 | 4 = 374.'
  },
  {
    id: 'div-chunking',
    category: '/',
    badge: 'Division',
    title: 'Friendly Chunking',
    summary: 'Pull out the biggest obvious multiple of the divisor (×10, ×20, ×5), divide the remainder, and add the pieces.',
    exampleProblem: '168 ÷ 7',
    exampleSteps: '140 ÷ 7 = 20, remainder 28 ÷ 7 = 4 → 24',
    cue: 'Faster and cleaner than visualizing vertical long division.'
  },
  {
    id: 'div-scale',
    category: '/',
    badge: 'Division',
    title: 'Scale Both Sides Together',
    summary: 'Double or halve both dividend and divisor simultaneously until the divisor becomes a clean 1-digit number or multiple of 10.',
    exampleProblem: '210 ÷ 15',
    exampleSteps: 'Double both → 420 ÷ 30 → 42 ÷ 3 = 14',
    cue: 'Works wonders for ÷12, ÷14, ÷15, ÷16, ÷25, and ÷35.'
  },
  {
    id: 'div-reciprocal',
    category: '/',
    badge: 'Division',
    title: 'Divide by 5 or 25 via Multiplication',
    summary: 'Instead of dividing by 5, double and move the decimal one place left. For ÷25, multiply by 4 and divide by 100.',
    exampleProblem: '340 ÷ 5',
    exampleSteps: '340 × 2 = 680 → 680 ÷ 10 = 68',
    cue: 'For 650 ÷ 25: 650 × 4 = 2600 → 26.'
  },
  {
    id: 'div-last-digit',
    category: '/',
    badge: 'Division',
    title: 'First & Last Digit Lock',
    summary: 'Use magnitude to lock the tens digit, then match the ones digit of (divisor × ?) to the dividend’s last digit.',
    exampleProblem: '224 ÷ 7',
    exampleSteps: '7×30 = 210 (tens = 3); 7 × ? ends in 4 → ? = 2 → 32',
    cue: 'Essential for exact division drills with divisors 3, 7, 9, 13, 17.'
  },
  {
    id: 'zen-quiet-mind',
    category: 'zen',
    badge: 'Speed & Flow',
    title: 'Drop Subvocalization',
    summary: 'Do not silently speak every word ("forty-seven plus thirty-eight"). Let your eyes read the digits and immediately jump to the intermediate number.',
    exampleProblem: '47 + 38',
    exampleSteps: 'See "77" → see "85" without narrating full sentences',
    cue: 'Subvocalizing caps speed around 20 problems/min; visual chunking doubles it.'
  },
  {
    id: 'zen-rhythm',
    category: 'zen',
    badge: 'Speed & Flow',
    title: 'Smooth Pace Beats Panic',
    summary: 'Accuracy creates speed. Rushing a guess breaks your streak and adds 2+ seconds of recovery. Keep breathing steady and commit only to numbers you trust.',
    exampleProblem: '90%+ first-try target',
    exampleSteps: 'Pause 200ms to verify carry → type cleanly in one burst',
    cue: 'With Instant Flow Check on, your fingers only need to tap the final digits.'
  }
];
