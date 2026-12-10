---
title: "Gaze and visual attention"
excerpt: "Do vision-language models know who looks at what, and when?<br/><img src='/images/gaze.svg' alt='Three moments of a scene: a child looks at a ball, then the child and an adult look at each other, then both look at a block.' style='width:100%; max-width:560px; height:auto'>"
collection: portfolio
---

<img src='/images/gaze.svg' alt='Three moments of a scene: a child looks at a ball, then the child and an adult look at each other, then both look at a block.' style='width:100%; max-width:640px; height:auto'>

I study where people look and what that tells us about attention, together with researchers at the University of Surrey.

**W³Gaze VQA** is a manually annotated video benchmark that asks vision large language models who looks at what, and when: 381 video clips, about 640,000 frame-level questions and 16,000 questions about time. The strongest of 16 models answers only 41% correctly, so following gaze through time is still an open problem.

My part: I built the benchmark's gaze-tracking agent, a training-free agent that follows each person's gaze through a video with 85% fewer calls to the gaze estimator than estimating gaze in every frame, and helped with the annotation.

[Paper on arXiv](https://arxiv.org/abs/2611.36731) · [Code](https://github.com/shayan137/GazeVQA)
