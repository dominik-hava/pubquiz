/**
 * Turns the quiz model into the ordered list of slides.
 *
 * Per quiz:   intro → rules → every round → quiz end
 * Per round:  round intro → (new topic slide before every topic after the first)
 *             → questions → guess → hand-in → answers intro → answers → guess answer → round end
 *
 * A slide is a plain object: { kind, round, topic?, question?, revealSteps? }.
 * `revealSteps` = how many presses it takes before moving on (1 = show answer first).
 */
(function (PQ) {
  'use strict';

  function buildSlides(quiz) {
    const slides = [];
    if (quiz.showIntro) slides.push({ kind: 'intro' });
    if (quiz.showRules) slides.push({ kind: 'rules' });

    quiz.rounds.forEach((round, index) => {
      round.firstSlide = slides.length;
      slides.push({ kind: 'round-intro', round });

      round.topics.forEach((topic, t) => {
        if (t > 0) slides.push({ kind: 'topic', round, topic });
        topic.questions.forEach((question) => slides.push({ kind: 'question', round, topic, question }));
      });

      if (round.guess) slides.push({ kind: 'guess', round, question: round.guess });
      slides.push({ kind: 'handin', round });
      slides.push({ kind: 'answers-intro', round });
      round.questions.forEach((question) => slides.push({ kind: 'answer', round, topic: question.topic, question, revealSteps: 1 }));
      if (round.guess) slides.push({ kind: 'guess-answer', round, question: round.guess, revealSteps: 1 });
      slides.push({ kind: 'round-end', round, isLast: index === quiz.rounds.length - 1 });
    });
    return slides;
  }

  PQ.buildSlides = buildSlides;
})(window.PubQuiz);
