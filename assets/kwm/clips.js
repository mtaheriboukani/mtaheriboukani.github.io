/* Keep What Matters: the clips (built by build_data.py; captions from each source's transcript). */
window.KWM_CLIPS = [
 {
  "id": "c1",
  "title": "The team laughs",
  "where": "AMI meeting IS1007d",
  "len": 24.5,
  "video": "/assets/kwm/c1.mp4",
  "poster": "/assets/kwm/c1.jpg",
  "orig": "/assets/kwm/c1_orig.mp3",
  "grid": true,
  "sounds": [
   {
    "id": "typing",
    "label": "Laptop typing, off-screen",
    "role": "reduce",
    "kind": "typing",
    "spans": [
     [
      1.2,
      4.7
     ],
     [
      15.0,
      18.5
     ]
    ],
    "why": "Nobody on screen is typing, and nobody reacts to it. It only competes with the voices.",
    "src": "/assets/kwm/c1_typing.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "breath",
    "label": "Breathing into a headset mic",
    "role": "reduce",
    "kind": "breath",
    "spans": [
     [
      19.5,
      23.5
     ]
    ],
    "why": "Someone breathes steadily into their microphone while D is talking. Nobody reacts, and it only gets in the way of the words.",
    "src": "/assets/kwm/c1_breath.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [
   {
    "id": "laughs",
    "label": "Laughter",
    "role": "keep",
    "kind": "voice",
    "spans": [
     [
      5.0,
      8.38
     ],
     [
      9.92,
      12.71
     ],
     [
      11.93,
      12.53
     ],
     [
      12.31,
      12.91
     ],
     [
      12.75,
      13.35
     ]
    ],
    "why": "The laughs are part of the conversation: B laughs first, then D, and the others join in.",
    "fixed": true
   }
  ],
  "react": [
   {
    "t": 9.9,
    "text": "D laughs along with B"
   }
  ],
  "caps": [
   {
    "t0": 1.11,
    "t1": 3.87,
    "who": "A",
    "text": "Uh the teamwork was very very good."
   },
   {
    "t0": 3.59,
    "t1": 4.67,
    "who": "C",
    "text": "Very democratic."
   },
   {
    "t0": 3.87,
    "t1": 6.91,
    "who": "A",
    "text": "I was really I am very satisfying to work with"
   },
   {
    "t0": 8.25,
    "t1": 12.31,
    "who": "A",
    "text": "with you."
   },
   {
    "t0": 8.42,
    "t1": 12.75,
    "who": "C",
    "text": "Thank you."
   },
   {
    "t0": 10.6,
    "t1": 11.93,
    "who": "B",
    "text": "Thank you."
   },
   {
    "t0": 12.31,
    "t1": 14.63,
    "who": "A",
    "text": "Oh."
   },
   {
    "t0": 15.45,
    "t1": 16.12,
    "who": "C",
    "text": "Alright."
   },
   {
    "t0": 16.58,
    "t1": 16.98,
    "who": "B",
    "text": "Alright."
   },
   {
    "t0": 17.85,
    "t1": 19.86,
    "who": "D",
    "text": "And new ideas found."
   },
   {
    "t0": 19.86,
    "t1": 23.94,
    "who": "D",
    "text": "Any new ideas to make these presentations more interactive and more interesting?"
   }
  ]
 },
 {
  "id": "c2",
  "title": "A parrot sings at the zoo",
  "where": "Disney's Animal Kingdom, filmed by Matanya",
  "len": 22.0,
  "video": "/assets/kwm/c2.mp4",
  "poster": "/assets/kwm/c2.jpg",
  "orig": "/assets/kwm/c2_orig.mp3",
  "sounds": [
   {
    "id": "child",
    "label": "A child crying in the crowd",
    "role": "reduce",
    "kind": "crying",
    "spans": [
     [
      7.5,
      11.5
     ],
     [
      16.0,
      19.0
     ]
    ],
    "why": "A toddler crying off-screen, and the keeper and the parrot carry on without a glance. Autistic adults name children crying among the sounds that are hardest to bear.",
    "src": "/assets/kwm/c2_child.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [
   {
    "id": "song",
    "label": "The parrot singing",
    "role": "keep",
    "kind": "music",
    "spans": [
     [
      5.5,
      21.6
     ]
    ],
    "why": "The keeper holds the microphone up and everyone watches: the song is the show. A filter that turns music down would silence it."
   }
  ],
  "react": [
   {
    "t": 5.2,
    "text": "The keeper holds the microphone to the parrot"
   }
  ],
  "caps": [
   {
    "t0": 0.0,
    "t1": 2.6,
    "who": "",
    "text": "[The keeper talks to the visitors]"
   }
  ]
 },
 {
  "id": "c3",
  "title": "A tigress in the forest",
  "where": "A walk with the Tigress, filmed by Ismail Shariff",
  "len": 17.5,
  "video": "/assets/kwm/c3.mp4",
  "poster": "/assets/kwm/c3.jpg",
  "orig": null,
  "sounds": [
   {
    "id": "birds",
    "label": "Forest birds",
    "role": "keep",
    "kind": "birds",
    "spans": [
     [
      0.0,
      17.5
     ]
    ],
    "why": "The forest she walks through. Without it the scene is a silent picture, and the birds are how a forest tells you what is moving in it.",
    "src": "/assets/kwm/c3_birds.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "peacock",
    "label": "A peacock calling",
    "role": "keep",
    "kind": "animal",
    "spans": [
     [
      2.5,
      5.3
     ],
     [
      11.5,
      12.8
     ]
    ],
    "why": "In India's forests peafowl cry out when a big cat is on the move. The call is the forest's own warning that she is there.",
    "src": "/assets/kwm/c3_peacock.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "engine",
    "label": "The safari vehicle's engine",
    "role": "reduce",
    "kind": "machine",
    "spans": [
     [
      0.0,
      17.5
     ]
    ],
    "why": "The vehicle the camera sits in, idling. It tells you nothing about the tigress and lies over every other sound.",
    "src": "/assets/kwm/c3_engine.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "shutter",
    "label": "Camera shutters",
    "role": "reduce",
    "kind": "camera",
    "spans": [
     [
      6.0,
      7.9
     ],
     [
      13.0,
      15.4
     ]
    ],
    "why": "Photographers in the next seat. The clicking tells you nothing about her and pulls attention away from the forest.",
    "src": "/assets/kwm/c3_shutter.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [],
  "caps": []
 },
 {
  "id": "c4",
  "title": "The siren is the warning",
  "where": "Tears of Steel (Blender Foundation)",
  "len": 24.0,
  "video": "/assets/kwm/c4.mp4",
  "poster": "/assets/kwm/c4.jpg",
  "orig": "/assets/kwm/c4_orig.mp3",
  "sounds": [
   {
    "id": "siren",
    "label": "Air-raid siren",
    "role": "keep",
    "kind": "siren",
    "spans": [
     [
      16.0,
      24.0
     ]
    ],
    "why": "The sniper takes aim as the siren starts: it is the warning the scene turns on. A filter that mutes every siren would remove it.",
    "src": "/assets/kwm/c4_siren.mp3",
    "gainDb": 0.0,
    "harsh": true
   }
  ],
  "inner": [],
  "react": [
   {
    "t": 18.0,
    "text": "The sniper takes aim"
   }
  ],
  "caps": [
   {
    "t0": 9.4,
    "t1": 11.4,
    "who": "",
    "text": "I heard you guys talking last night."
   },
   {
    "t0": 14.4,
    "t1": 16.4,
    "who": "",
    "text": "It's not my fault, you know."
   }
  ]
 },
 {
  "id": "c5",
  "title": "Pivot!",
  "where": "Friends, season 5 episode 16 (Warner Bros. Television)",
  "len": 22.5,
  "video": "/assets/kwm/c5.mp4",
  "poster": "/assets/kwm/c5.jpg",
  "orig": "/assets/kwm/c5_orig.mp3",
  "ownLabel": "Dialogue, separated",
  "sounds": [
   {
    "id": "door",
    "label": "A door slamming upstairs",
    "role": "reduce",
    "kind": "door",
    "spans": [
     [
      3.4,
      4.4
     ]
    ],
    "why": "A neighbour's door, a floor up. Ross, Rachel and Chandler are busy with the couch and never react.",
    "src": "/assets/kwm/c5_door.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "steps",
    "label": "Footsteps on the stairs above",
    "role": "reduce",
    "kind": "footsteps",
    "spans": [
     [
      4.5,
      8.9
     ]
    ],
    "why": "Someone climbing the stairwell, out of sight. Nobody looks up, and it only competes with the lines.",
    "src": "/assets/kwm/c5_steps.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "laughs",
    "label": "Studio audience laughing",
    "role": "reduce",
    "kind": "laughter",
    "spans": [
     [
      0.0,
      1.6
     ],
     [
      5.0,
      6.5
     ],
     [
      7.0,
      13.5
     ],
     [
      14.5,
      17.5
     ],
     [
      18.0,
      22.5
     ]
    ],
    "why": "The audience in the studio, not anyone in the scene: Ross, Rachel and Chandler never hear it. Turned down, the lines come through more clearly, and the joke is still there on screen.",
    "src": "/assets/kwm/c5_laughs.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [
   {
    "t": 17.1,
    "text": "Chandler snaps at Ross"
   }
  ],
  "caps": [
   {
    "t0": 0.54,
    "t1": 2.46,
    "who": "Ross",
    "text": "Up! Yes!"
   },
   {
    "t0": 2.96,
    "t1": 4.96,
    "who": "Ross",
    "text": "Here we go! Pivot!"
   },
   {
    "t0": 5.67,
    "t1": 16.89,
    "who": "Ross",
    "text": "Pivot! Pivot! Pivot!"
   },
   {
    "t0": 17.06,
    "t1": 20.18,
    "who": "Chandler",
    "text": "Shut up! Shut up! Shut up!"
   }
  ]
 },
 {
  "id": "c6",
  "title": "A restless lecture hall",
  "where": "MIT 18.06, Gilbert Strang",
  "len": 22.0,
  "video": "/assets/kwm/c6.mp4",
  "poster": "/assets/kwm/c6.jpg",
  "orig": "/assets/kwm/c6_orig.mp3",
  "sounds": [
   {
    "id": "chairs",
    "label": "Chairs scraping on the floor",
    "role": "reduce",
    "kind": "furniture",
    "spans": [
     [
      2.5,
      5.5
     ],
     [
      14.5,
      18.5
     ]
    ],
    "why": "Students moving their chairs further back. The lecture goes on and nobody turns round.",
    "src": "/assets/kwm/c6_chairs.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "tapping",
    "label": "A pencil tapping on a chair",
    "role": "reduce",
    "kind": "tapping",
    "spans": [
     [
      8.5,
      11.0
     ]
    ],
    "why": "A restless tapping a few seats away. It carries nothing about the lecture and keeps pulling attention from the words.",
    "src": "/assets/kwm/c6_tapping.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [],
  "caps": [
   {
    "t0": 0.0,
    "t1": 1.9,
    "who": "Lecturer",
    "text": "Do we go through the origin or not?"
   },
   {
    "t0": 1.9,
    "t1": 5.02,
    "who": "Lecturer",
    "text": "In this case, yes, because there's a zero over there."
   },
   {
    "t0": 5.02,
    "t1": 7.27,
    "who": "Lecturer",
    "text": "In this case we don't go through the origin,"
   },
   {
    "t0": 7.27,
    "t1": 11.22,
    "who": "Lecturer",
    "text": "because if x and y are zero, we don't get three."
   },
   {
    "t0": 11.22,
    "t1": 15.35,
    "who": "Lecturer",
    "text": "So, let me again say suppose y is zero,"
   },
   {
    "t0": 15.35,
    "t1": 17.56,
    "who": "Lecturer",
    "text": "what x do we actually get?"
   },
   {
    "t0": 17.56,
    "t1": 22.0,
    "who": "Lecturer",
    "text": "If y is zero, then I get x is minus three."
   }
  ]
 },
 {
  "id": "c7",
  "title": "A café's opening day",
  "where": "Koffiehuis De Branderij, in Dutch (AAVISIE)",
  "len": 22.0,
  "video": "/assets/kwm/c7.mp4",
  "poster": "/assets/kwm/c7.jpg",
  "orig": "/assets/kwm/c7_orig.mp3",
  "sounds": [
   {
    "id": "grinder",
    "label": "Coffee grinder",
    "role": "reduce",
    "kind": "machine",
    "spans": [
     [
      6.5,
      9.5
     ]
    ],
    "why": "Behind the counter, out of the picture. The interview carries on, and the grinding only covers the answer.",
    "src": "/assets/kwm/c7_grinder.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "espresso",
    "label": "Espresso machine",
    "role": "reduce",
    "kind": "machine",
    "spans": [
     [
      12.5,
      16.5
     ]
    ],
    "why": "The pump and the steam of a coffee being made. Nobody turns to it.",
    "src": "/assets/kwm/c7_espresso.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "chatter",
    "label": "Café chatter",
    "role": "reduce",
    "kind": "voices",
    "spans": [
     [
      0.0,
      22.0
     ]
    ],
    "why": "Other customers talking at their tables. Nobody here is meant to follow it, and it covers the answer.",
    "src": "/assets/kwm/c7_chatter.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [],
  "caps": [
   {
    "t0": 0.0,
    "t1": 4.9,
    "who": "",
    "text": "[Speech in Dutch, over the opening-day crowd]"
   },
   {
    "t0": 5.0,
    "t1": 22.0,
    "who": "",
    "text": "[In Dutch: a staff member answers the interviewer]"
   }
  ]
 },
 {
  "id": "c8",
  "title": "Typing that matters",
  "where": "MIT 6.0001, Ana Bell",
  "len": 22.0,
  "video": "/assets/kwm/c8.mp4",
  "poster": "/assets/kwm/c8.jpg",
  "orig": "/assets/kwm/c8_orig.mp3",
  "sounds": [
   {
    "id": "typing",
    "label": "The lecturer typing print(3+2)",
    "role": "keep",
    "kind": "typing",
    "spans": [
     [
      14.7,
      19.7
     ]
    ],
    "why": "The typing is the demonstration: the code appears on screen as she types it. The same kind of sound was turned down in \"The team laughs\".",
    "src": "/assets/kwm/c8_typing.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [
   {
    "t": 14.7,
    "text": "The code appears on screen"
   }
  ],
  "caps": [
   {
    "t0": 0.0,
    "t1": 2.2,
    "who": "Lecturer",
    "text": "But it didn't actually print anything."
   },
   {
    "t0": 2.2,
    "t1": 4.15,
    "who": "Lecturer",
    "text": "If you type this into the console,"
   },
   {
    "t0": 4.15,
    "t1": 5.92,
    "who": "Lecturer",
    "text": "it does show you this value, but that's"
   },
   {
    "t0": 5.92,
    "t1": 11.47,
    "who": "Lecturer",
    "text": "just like peeking into the value for you as a programmer."
   },
   {
    "t0": 11.47,
    "t1": 13.41,
    "who": "Lecturer",
    "text": "It's not actually printing it out to anyone."
   },
   {
    "t0": 13.41,
    "t1": 14.87,
    "who": "Lecturer",
    "text": "If you want to print something out,"
   },
   {
    "t0": 14.87,
    "t1": 19.99,
    "who": "Lecturer",
    "text": "you have to use the print statement like that."
   },
   {
    "t0": 19.99,
    "t1": 22.0,
    "who": "Lecturer",
    "text": "In this case, this is actually going to print this number"
   }
  ]
 },
 {
  "id": "c9",
  "title": "A cooking contest",
  "where": "Yokota Air Base dining hall (U.S. Navy AFN video)",
  "len": 22.0,
  "video": "/assets/kwm/c9.mp4",
  "poster": "/assets/kwm/c9.jpg",
  "orig": "/assets/kwm/c9_orig.mp3",
  "sounds": [
   {
    "id": "hood",
    "label": "Extractor hood humming",
    "role": "reduce",
    "kind": "hum",
    "spans": [
     [
      4.0,
      12.5
     ]
    ],
    "why": "A hood switched on over a stove: a steady hum under the report that carries nothing.",
    "src": "/assets/kwm/c9_hood.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "timer",
    "label": "A timer beeping",
    "role": "reduce",
    "kind": "alarm",
    "spans": [
     [
      13.6,
      16.4
     ]
    ],
    "why": "A timer goes off somewhere, and nobody on screen goes to it or even looks up.",
    "src": "/assets/kwm/c9_timer.mp3",
    "gainDb": 0.0,
    "harsh": false
   },
   {
    "id": "sizzle",
    "label": "Oil sizzling in a pan",
    "role": "reduce",
    "kind": "sizzle",
    "spans": [
     [
      17.6,
      22.0
     ]
    ],
    "why": "A pan frying off camera: a steady hiss under the report that nobody turns to.",
    "src": "/assets/kwm/c9_sizzle.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [],
  "react": [],
  "caps": [
   {
    "t0": 2.9,
    "t1": 22.0,
    "who": "",
    "text": "[A reporter describes the cooking contest]"
   }
  ]
 },
 {
  "id": "c10",
  "title": "The music is the lesson",
  "where": "Yale MUSI 112, Craig Wright's class",
  "len": 22.0,
  "video": "/assets/kwm/c10.mp4",
  "poster": "/assets/kwm/c10.jpg",
  "orig": "/assets/kwm/c10_orig.mp3",
  "sounds": [
   {
    "id": "chatter",
    "label": "Students chatting",
    "role": "reduce",
    "kind": "voices",
    "spans": [
     [
      0.0,
      22.0
     ]
    ],
    "why": "Background voices that nobody is meant to follow.",
    "src": "/assets/kwm/c10_chatter.mp3",
    "gainDb": 0.0,
    "harsh": false
   }
  ],
  "inner": [
   {
    "id": "viola",
    "label": "Viola playing a scale",
    "role": "keep",
    "kind": "music",
    "spans": [
     [
      9.5,
      20.4
     ]
    ],
    "why": "The scale is the example being taught. A filter that turns music down would remove the lesson itself."
   }
  ],
  "react": [
   {
    "t": 9.5,
    "text": "The violist plays"
   }
  ],
  "caps": [
   {
    "t0": 0.4,
    "t1": 7.9,
    "who": "Violist",
    "text": "So again, this is on a viola, so it has a deeper, darker timbre than a violin, but here's a scale."
   },
   {
    "t0": 20.5,
    "t1": 22.0,
    "who": "Professor",
    "text": "Wow. You did something there at the end."
   }
  ]
 }
];
