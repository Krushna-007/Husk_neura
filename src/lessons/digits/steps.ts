// Copyright (c) 2025-2026 Krushna Parmar. All rights reserved. Not open source: see LICENSE.md.
// No copying, no reuse and no AI training without written permission. SPDX-License-Identifier: LicenseRef-Neura
/** The words of the lesson. One idea for each step. */
import { TEST_ACCURACY } from "./network";

export interface Step {
  title: string;
  text: string[];
  /** Something to do on the stage. */
  task: string;
  quiz: {
    question: string;
    options: string[];
    correct: number;
    /** Shown after any answer. */
    because: string;
  };
}

const right = `${(TEST_ACCURACY * 100).toFixed(1)}%`;
const wrongInTenThousand = Math.round((1 - TEST_ACCURACY) * 10000);

export const STEPS: Step[] = [
  {
    title: "A picture is a grid of numbers",
    text: [
      "The network never sees a digit. It gets 28 rows of 28 numbers, where 0 is empty paper and 1 is full ink.",
      "That makes 784 numbers. Everything after this is arithmetic on them.",
    ],
    task: "Point at the picture to read its numbers. Then draw your own digit below.",
    quiz: {
      question: "What does the network get when you draw a 7?",
      options: ["The word seven", "784 numbers", "The path your hand took"],
      correct: 1,
      because: "Only the ink level of each pixel goes in. The order you drew it in is lost.",
    },
  },
  {
    title: "A filter looks for one small pattern",
    text: [
      "A filter is a 5 by 5 square of weights. It lies on the picture, multiplies each pixel by the weight on top of it and adds everything up.",
      "The sum is large where the picture looks like the filter. Sliding it over every place gives a new picture: a feature map. This layer has 8 filters.",
    ],
    task: "Press play to slide the filter, or point at the picture. Try another filter and compare the maps.",
    quiz: {
      question: "Why do the 8 maps look different from each other?",
      options: ["Each filter has its own weights", "Each one sees another part of the picture", "They are drawn in random colours"],
      correct: 0,
      because: "All 8 filters cross the whole picture. Their weights differ, so each one answers to another pattern. Training found those weights.",
    },
  },
  {
    title: "ReLU keeps only the matches",
    text: [
      "A sum can be negative, shown in blue. That means the opposite of the pattern was there. ReLU turns every negative number into 0 and leaves the rest alone.",
      "Without a step like this, any number of layers in a row could be replaced by a single one.",
    ],
    task: "Point at a blue place in the map on the left and watch what is left of it.",
    quiz: {
      question: "What does ReLU make of -3?",
      options: ["3", "-3", "0"],
      correct: 2,
      because: "Anything below zero becomes 0. A 3 would stay 3.",
    },
  },
  {
    title: "Pooling keeps the strongest of four",
    text: [
      "Max pooling cuts each map into blocks of 2 by 2 pixels and keeps the largest number of each block. A map of 28 by 28 becomes 14 by 14.",
      "Whether a stroke is there matters more than its exact pixel, so a digit that moves a little still looks similar.",
    ],
    task: "Point at a map to see which of the four numbers wins.",
    quiz: {
      question: "How many of the numbers are left after 2 by 2 pooling?",
      options: ["A half", "A quarter", "All of them"],
      correct: 1,
      because: "One number stays for every four. The next layers have less to calculate.",
    },
  },
  {
    title: "The second layer combines patterns",
    text: [
      "These 16 filters do not look at the picture. They look at all 8 maps at once, so they can answer to combinations, such as two strokes that meet.",
      "Each filter weighs every earlier map differently. After it, pooling halves the size again, to 7 by 7.",
    ],
    task: "Click one of the 16 maps. The bars show which earlier maps it is built from.",
    quiz: {
      question: "What does a filter in the second layer take in?",
      options: ["The original picture", "One earlier map", "A small area of all 8 earlier maps"],
      correct: 2,
      because: "Its weights form a block of 3 by 3 by 8, so it covers the same small place in every earlier map.",
    },
  },
  {
    title: "Flatten puts the numbers in one row",
    text: [
      "There are now 16 maps of 7 by 7. The next layer wants a plain row of numbers, so they are laid out place by place: 7 × 7 × 16 = 784.",
      "Nothing is calculated here. That it is 784 again, like the picture, is a coincidence. These numbers now stand for patterns, not for ink.",
    ],
    task: "Point at a map to see where that number ends up in the row.",
    quiz: {
      question: "How many weights does Flatten have?",
      options: ["None", "784", "16"],
      correct: 0,
      because: "It only changes the order, so there is nothing to learn.",
    },
  },
  {
    title: "32 neurons weigh the evidence",
    text: [
      "Each neuron in this layer looks at all 784 numbers and has a weight for every one of them. It answers strongly when the patterns it cares about are there together.",
      "Most weights of this network are here: 784 × 32, and one bias for each neuron.",
    ],
    task: "Click a neuron on the stage to see which digits it speaks for, and which it speaks against.",
    quiz: {
      question: "How many weights and biases are in this layer?",
      options: ["816", "25,120", "784"],
      correct: 1,
      because: "784 × 32 is 25,088 weights. With 32 biases that makes 25,120, out of 26,826 in the whole network.",
    },
  },
  {
    title: "Scores become an answer",
    text: [
      "The last layer adds up the votes into one score for each digit. Scores can be any number, so softmax turns them into shares that add up to 100%.",
      "A small lead in score becomes a large lead in share. The digit with the largest share is the answer.",
    ],
    task: "Draw something between a 4 and a 9 below and watch the shares move.",
    quiz: {
      question: "You draw a star. What does the network answer?",
      options: ["Nothing", "Not a digit", "One of the ten digits"],
      correct: 2,
      because: "The shares always add up to 100% over ten digits. It has no way to say that it does not know.",
    },
  },
  {
    title: "Sure is not the same as right",
    text: [
      `This network reads ${right} of 10,000 test digits correctly. That leaves ${wrongInTenThousand} mistakes, and six of them are here.`,
      "In all six it gave its wrong answer more than 95%. A share tells you how the ten digits compare, not how likely it is that the answer is true.",
    ],
    task: "Load a mistake, then follow it through the layers. Can you see what misled it?",
    quiz: {
      question: "What would help most with digits like these?",
      options: ["Showing it more digits like them in training", "Drawing with a thicker pen", "A higher percentage"],
      correct: 0,
      because: "A network learns from examples. Unusual writing it has rarely seen is where it fails most.",
    },
  },
];
