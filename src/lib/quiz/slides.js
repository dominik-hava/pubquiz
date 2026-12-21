/*
 * Order of slides
 *   quiz:   intro → rules → rounds
 *   round:  round intro → topics with their questions ("Nové téma" before every topic after the first)
 *           → guess → hand-in → answers intro → answers → guess answer → round end
 *
 * revealSteps: how many presses the slide takes before moving on (answers start hidden).
 */
export function buildSlides(quiz) {
  const slides = [];
  const roundStarts = [];
  if (quiz.showIntro) slides.push({ kind: 'intro' });
  if (quiz.showRules) slides.push({ kind: 'rules' });

  quiz.rounds.forEach((round, index) => {
    roundStarts.push(slides.length);
    slides.push({ kind: 'round-intro', round });

    round.topics.forEach((topic, topicIndex) => {
      if (topicIndex > 0) slides.push({ kind: 'topic', round, topic });
      for (const question of topic.questions) {
        slides.push({ kind: 'question', round, topic, question });
      }
    });

    if (round.guess) slides.push({ kind: 'guess', round, question: round.guess });
    slides.push({ kind: 'handin', round });
    slides.push({ kind: 'answers-intro', round });
    for (const question of round.questions) {
      slides.push({ kind: 'answer', round, topic: question.topic, question, revealSteps: 1 });
    }
    if (round.guess) slides.push({ kind: 'guess-answer', round, question: round.guess, revealSteps: 1 });

    const isLast = index === quiz.rounds.length - 1;
    slides.push({ kind: 'round-end', round, isLast });
  });

  return { slides, roundStarts };
}
