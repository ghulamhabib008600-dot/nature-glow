/* ==========================================================================
   Nature Glow - centralized product catalog and sample reviews.
   NOTE: Ingredient lists, stock numbers, ratings and popularity values are
   SAMPLE content. Replace them with the real label data before launch.
   ========================================================================== */
(function (root) {
  'use strict';

  var products = [
    {
      id: 'organic-face-wash',
      slug: 'organic-face-wash',
      name: 'Organic Face Wash',
      category: 'Face Care',
      price: 1200,
      shortDesc: 'A gentle daily gel cleanser with aloe and chamomile.',
      description:
        'A light, foaming gel cleanser designed for everyday use. It lifts away dirt, oil and the day\'s buildup while aiming to leave skin feeling clean and comfortable rather than tight. Suitable for use morning and night as the first step of a simple routine.',
      benefits: [
        'Cleanses away dirt, excess oil and makeup residue',
        'Aloe and chamomile help skin feel soothed after washing',
        'Light gel texture that rinses off easily',
        'Designed for daily use as part of a simple routine'
      ],
      ingredients: [
        'Aqua (water)', 'Aloe barbadensis leaf juice', 'Coco-glucoside (mild cleanser)',
        'Glycerin', 'Chamomilla recutita (chamomile) extract', 'Panthenol (vitamin B5)',
        'Citric acid', 'Phenoxyethanol (preservative)'
      ],
      usage: [
        'Wet your face with lukewarm water.',
        'Massage a coin-sized amount onto skin for 30 to 60 seconds, avoiding the eye area.',
        'Rinse thoroughly and pat dry.',
        'Use morning and night. Do a patch test before first use.'
      ],
      stock: 40,
      rating: 4.6,
      popularity: 95,
      bestSeller: true,
      isNew: false,
      tags: ['cleanser', 'wash', 'daily', 'aloe', 'chamomile'],
      images: ['images/products/organic-face-wash-1.svg', 'images/products/organic-face-wash-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Organic Face Wash pump bottle'
    },
    {
      id: 'vitamin-c-serum',
      slug: 'vitamin-c-serum',
      name: 'Vitamin C Serum',
      category: 'Serums',
      price: 2000,
      shortDesc: 'A lightweight brightening-care serum with a stable vitamin C derivative.',
      description:
        'A lightweight, fast-absorbing serum made with ascorbyl glucoside, a stable form of vitamin C, together with hyaluronic acid for hydration. Used consistently as part of a routine, it helps skin look fresher and more radiant. Results vary from person to person.',
      benefits: [
        'Helps skin look brighter and more radiant with regular use',
        'Hyaluronic acid adds a light layer of hydration',
        'Antioxidant-rich formula to support everyday skin care',
        'Non-greasy texture that layers well under moisturizer'
      ],
      ingredients: [
        'Aqua (water)', 'Ascorbyl glucoside (vitamin C derivative)', 'Glycerin',
        'Sodium hyaluronate', 'Panthenol (vitamin B5)', 'Tocopherol (vitamin E)',
        'Phenoxyethanol (preservative)'
      ],
      usage: [
        'Apply to clean, dry skin in the morning.',
        'Dispense 3 to 4 drops and press gently onto face and neck.',
        'Follow with a moisturizer and a broad-spectrum sunscreen.',
        'Patch test first. Stop use if irritation occurs. Keep in a cool, dry place away from sunlight.'
      ],
      stock: 25,
      rating: 4.7,
      popularity: 90,
      bestSeller: false,
      isNew: true,
      tags: ['serum', 'vitamin c', 'brightening', 'hyaluronic'],
      images: ['images/products/vitamin-c-serum-1.svg', 'images/products/vitamin-c-serum-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Vitamin C Serum dropper bottle'
    },
    {
      id: 'aloe-vera-gel',
      slug: 'aloe-vera-gel',
      name: 'Aloe Vera Gel',
      category: 'Face Care',
      price: 850,
      shortDesc: 'A cooling, multi-purpose aloe gel for face and body.',
      description:
        'A clear, cooling gel made around aloe vera leaf juice. It absorbs quickly, leaves a fresh and non-sticky finish, and can be used on the face, body or as a light layer after sun exposure. A simple, versatile product to keep in your daily routine.',
      benefits: [
        'Cooling, refreshing feel on skin',
        'Lightweight hydration without a heavy residue',
        'Can be used on face and body',
        'Works well as a light base before moisturizer'
      ],
      ingredients: [
        'Aloe barbadensis leaf juice', 'Aqua (water)', 'Glycerin', 'Carbomer (gel base)',
        'Allantoin', 'Tocopherol (vitamin E)', 'Phenoxyethanol (preservative)'
      ],
      usage: [
        'Apply a thin layer to clean skin on the face or body.',
        'Massage gently until absorbed.',
        'Use once or twice daily, or as needed.',
        'For external use only. Avoid contact with eyes. Patch test before first use.'
      ],
      stock: 60,
      rating: 4.5,
      popularity: 88,
      bestSeller: true,
      isNew: false,
      tags: ['aloe', 'gel', 'soothing', 'hydrating'],
      images: ['images/products/aloe-vera-gel-1.svg', 'images/products/aloe-vera-gel-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Aloe Vera Gel tube'
    },
    {
      id: 'herbal-hair-oil',
      slug: 'herbal-hair-oil',
      name: 'Herbal Hair Oil',
      category: 'Hair Care',
      price: 1500,
      shortDesc: 'A nourishing blend of coconut, sesame and castor oils with amla.',
      description:
        'A traditional-style hair and scalp oil that blends coconut, sesame and castor oils with amla, rosemary and fenugreek extracts. Regular scalp massage with a nourishing oil can help hair feel softer and look shinier. Individual results vary and no specific hair-growth outcome is promised.',
      benefits: [
        'Nourishes dry hair and scalp',
        'Helps hair feel softer and look shinier',
        'Pleasant, relaxing scalp massage ritual',
        'Can be used as a pre-wash treatment'
      ],
      ingredients: [
        'Cocos nucifera (coconut) oil', 'Sesamum indicum (sesame) seed oil',
        'Ricinus communis (castor) seed oil', 'Phyllanthus emblica (amla) extract',
        'Rosmarinus officinalis (rosemary) extract', 'Trigonella foenum-graecum (fenugreek) extract',
        'Tocopherol (vitamin E)'
      ],
      usage: [
        'Warm a small amount of oil between your palms.',
        'Massage into the scalp and along the lengths of your hair.',
        'Leave on for 1 to 2 hours, or overnight if you prefer.',
        'Wash out with a mild shampoo. Patch test before first use.'
      ],
      stock: 30,
      rating: 4.4,
      popularity: 75,
      bestSeller: false,
      isNew: true,
      tags: ['hair', 'oil', 'scalp', 'herbal', 'amla'],
      images: ['images/products/herbal-hair-oil-1.svg', 'images/products/herbal-hair-oil-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Herbal Hair Oil bottle'
    },
    {
      id: 'whitening-face-cream',
      slug: 'whitening-face-cream',
      name: 'Whitening Face Cream',
      category: 'Face Care',
      price: 1300,
      shortDesc: 'A light day-and-night cream that helps skin look brighter and more even.',
      description:
        'A lightweight cream with niacinamide, licorice root extract and shea butter, formulated to help skin look brighter and more even-toned over time while keeping it moisturized. The name describes its brightening focus: it does not change your natural skin color, and results vary from person to person.',
      benefits: [
        'Helps skin look brighter and more even-toned with consistent use',
        'Moisturizes with shea butter and glycerin',
        'Lightweight texture suitable for day and night',
        'Does not change natural skin color'
      ],
      ingredients: [
        'Aqua (water)', 'Glycerin', 'Niacinamide (vitamin B3)', 'Butyrospermum parkii (shea) butter',
        'Glycyrrhiza glabra (licorice) root extract', 'Tocopherol (vitamin E)',
        'Phenoxyethanol (preservative)'
      ],
      usage: [
        'Apply a small amount to clean face and neck.',
        'Massage gently until absorbed.',
        'Use morning and night. Always use sunscreen during the day.',
        'Patch test before first use. Stop use if irritation occurs.'
      ],
      stock: 35,
      rating: 4.2,
      popularity: 70,
      bestSeller: false,
      isNew: true,
      tags: ['cream', 'moisturizer', 'brightening', 'niacinamide'],
      images: ['images/products/whitening-face-cream-1.svg', 'images/products/whitening-face-cream-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Whitening Face Cream jar'
    },
    {
      id: 'organic-body-lotion',
      slug: 'organic-body-lotion',
      name: 'Organic Body Lotion',
      category: 'Body Care',
      price: 1700,
      shortDesc: 'A rich, creamy lotion with shea butter, almond oil and calendula.',
      description:
        'A rich yet easily absorbed body lotion made with shea butter, sweet almond oil and calendula extract. It helps keep skin soft, smooth and moisturized, and is a good everyday choice for dry areas such as arms, legs, elbows and knees.',
      benefits: [
        'Helps keep skin soft, smooth and moisturized',
        'Shea butter and almond oil nourish dry areas',
        'Calendula extract for a gentle, comforting feel',
        'Absorbs well without a heavy finish'
      ],
      ingredients: [
        'Aqua (water)', 'Butyrospermum parkii (shea) butter', 'Prunus amygdalus dulcis (sweet almond) oil',
        'Glycerin', 'Theobroma cacao (cocoa) seed butter', 'Calendula officinalis extract',
        'Tocopherol (vitamin E)', 'Phenoxyethanol (preservative)'
      ],
      usage: [
        'Apply to clean, slightly damp skin after bathing.',
        'Massage in until absorbed, focusing on dry areas.',
        'Use once or twice daily.',
        'For external use only. Patch test before first use.'
      ],
      stock: 28,
      rating: 4.8,
      popularity: 92,
      bestSeller: true,
      isNew: false,
      tags: ['lotion', 'body', 'shea', 'moisturizer'],
      images: ['images/products/organic-body-lotion-1.svg', 'images/products/organic-body-lotion-2.svg'],
      imageAlt: 'Illustration of the Nature Glow Organic Body Lotion pump bottle'
    },
    {
      id: 'smooth-step-cream',
      slug: 'smooth-step-cream',
      name: 'Smooth Step Cream',
      category: 'Face Care',
      price: 1000,
      shortDesc: 'A whitening (brightening) night cream that helps skin look fresher and feel smooth.',
      description:
        'Smooth Step Cream is a whitening (brightening) cream made to be applied at night. With regular use it is designed to help skin look brighter, fresher and feel soft and smooth. Results differ from person to person, so use it regularly as part of your night routine.',
      benefits: [
        'Made for night-time use after cleansing your face',
        'Helps skin look brighter and fresher with regular use',
        'Helps skin feel soft and smooth',
        'Helps skin tone look more even',
        'Easy to apply as part of a simple night routine'
      ],
      ingredients: [
        'Full ingredient list will be added soon. Please check the label on the jar.'
      ],
      usage: [
        'Wash your face and pat it dry before bed.',
        'Apply a small amount on face and neck and massage gently until absorbed.',
        'Use at night. During the day, use sunscreen.',
        'Do a patch test before first use. Stop using it if irritation occurs.'
      ],
      stock: 10,
      rating: 0,
      popularity: 80,
      bestSeller: false,
      isNew: true,
      tags: ['cream', 'whitening', 'night cream', 'brightening'],
      images: ['images/products/smooth-step-cream-1.jpg'],
      imageAlt: 'Smooth Step Cream jar'
    },
    {
      id: 'mru-herbal-shampoo',
      slug: 'mru-herbal-shampoo',
      name: 'MRU Herbal Shampoo',
      category: 'Hair Care',
      price: 1250,
      freeDelivery: true,
      shortDesc: 'Herbal shampoo (half kg pack) that gently cleanses hair and scalp. Free delivery all over Pakistan.',
      description:
        'MRU Herbal Shampoo is a herbal hair-care shampoo that gently cleans hair and scalp. It helps reduce dandruff and excess oil, and helps hair look soft, shiny and strong. Results differ from person to person. Half kg pack. Delivery is free all over Pakistan (Cash on Delivery).',
      benefits: [
        'Gently cleans hair and scalp',
        'Helps reduce dandruff and excess oil',
        'Helps hair look soft, shiny and strong',
        'Half kg value pack',
        'Free delivery all over Pakistan'
      ],
      ingredients: [
        'Full ingredient list will be added soon. Please check the label on the bottle.'
      ],
      usage: [
        'Wet your hair well and take a small amount of shampoo.',
        'Massage gently on scalp and hair, then rinse thoroughly with water.',
        'Use as often as you normally wash your hair.',
        'Avoid contact with eyes. If irritation occurs, stop using it.'
      ],
      stock: 10,
      rating: 0,
      popularity: 85,
      bestSeller: false,
      isNew: true,
      tags: ['shampoo', 'herbal', 'hair', 'dandruff', 'mru'],
      images: ['images/products/mru-herbal-shampoo-1.jpg'],
      imageAlt: 'MRU Herbal Shampoo bottles'
    }
  ];

  // SAMPLE / DEMO reviews. These are NOT real customer reviews and are always
  // labelled as samples in the interface. Replace with genuine feedback.
  var reviews = [
    { id: 'd1', productId: 'organic-face-wash', name: 'Sample Reviewer 1', rating: 5, title: 'Gentle and refreshing', text: 'Sample text: the gel feels light and rinses off cleanly without leaving a tight feeling.' },
    { id: 'd2', productId: 'vitamin-c-serum', name: 'Sample Reviewer 2', rating: 5, title: 'Lightweight texture', text: 'Sample text: absorbs quickly and sits nicely under moisturizer.' },
    { id: 'd3', productId: 'aloe-vera-gel', name: 'Sample Reviewer 3', rating: 4, title: 'Cooling and simple', text: 'Sample text: a refreshing gel that I use on both face and arms.' },
    { id: 'd4', productId: 'herbal-hair-oil', name: 'Sample Reviewer 4', rating: 4, title: 'Nice scalp massage oil', text: 'Sample text: pleasant herbal scent and easy to wash out with shampoo.' },
    { id: 'd5', productId: 'whitening-face-cream', name: 'Sample Reviewer 5', rating: 4, title: 'Light everyday cream', text: 'Sample text: lightweight and not greasy, good as a daily moisturizer.' },
    { id: 'd6', productId: 'organic-body-lotion', name: 'Sample Reviewer 6', rating: 5, title: 'Soft and moisturized', text: 'Sample text: creamy but absorbs well, skin feels soft after bathing.' },
    { id: 'd7', productId: 'organic-body-lotion', name: 'Sample Reviewer 7', rating: 5, title: 'Great for dry weather', text: 'Sample text: a good choice for dry elbows and knees in winter.' },
    { id: 'd8', productId: 'organic-face-wash', name: 'Sample Reviewer 8', rating: 4, title: 'Good daily cleanser', text: 'Sample text: simple, effective and easy to add to a morning routine.' }
  ];

  root.NG_PRODUCTS = products;
  root.NG_REVIEWS = reviews;
})(typeof window !== 'undefined' ? window : globalThis);
