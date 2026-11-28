// Sample questions so the app works the moment it opens. Teachers can replace them from
// Admin → Questions (type them in, or import a CSV file).
let n = 0;
const id = () => 'q' + ++n;

const P = (text, answer) => ({ id: id(), text, answer });
const V = (image, text, answer) => ({ id: id(), image, text, answer });
const R = (theme, text, answer) => ({ id: id(), theme, text, answer });

export const SAMPLE_QUESTIONS = {
  passive: [
    P('Which is the largest planet in our solar system?', 'Jupiter'),
    P('Who wrote the Ramayana?', 'Valmiki'),
    P('Which is the largest ocean on Earth?', 'Pacific Ocean'),
    P('How many continents are there?', '7'),
    P('Who invented the telephone?', 'Alexander Graham Bell'),
    P('Which is the highest mountain peak in the world?', 'Mount Everest'),
    P('What is the currency of Japan?', 'Yen'),
    P('Which animal is the national animal of India?', 'Tiger'),
    P('How many days are there in a leap year?', '366'),
    P('Which gas do plants take in for photosynthesis?', 'Carbon dioxide'),
  ],
  visual: [
    V('hexagon.svg', 'What is the name of this shape?', 'Hexagon'),
    V('clock-3.svg', 'What time does this clock show?', '3 o’clock (3:00)'),
    V('traffic-red.svg', 'What should a driver do when this light is lit?', 'Stop'),
    V('equilateral.svg', 'What type of triangle is this, based on its sides?', 'Equilateral triangle'),
    V('circle-r7.svg', 'The radius of this circle is 7 cm. What is its diameter?', '14 cm'),
  ],
  rapid: [
    R('Maths', '12 × 12 = ?', '144'),
    R('Maths', 'Square root of 81?', '9'),
    R('Maths', 'Sum of the angles in a triangle?', '180°'),
    R('Maths', '15% of 200?', '30'),
    R('Maths', 'LCM of 4 and 6?', '12'),
    R('Maths', 'Perimeter of a square with side 5 cm?', '20 cm'),
    R('Maths', '7 squared?', '49'),
    R('Maths', 'Next prime number after 7?', '11'),
    R('Social', 'Capital of India?', 'New Delhi'),
    R('Social', 'Who was the first Prime Minister of India?', 'Jawaharlal Nehru'),
    R('Social', 'Who is called the Father of the Nation?', 'Mahatma Gandhi'),
    R('Social', 'How many states are there in India?', '28'),
    R('Social', 'Which is the longest river in India?', 'Ganga'),
    R('Social', 'On which date did the Constitution of India come into force?', '26 January 1950'),
    R('Social', 'Who is known as the Iron Man of India?', 'Sardar Vallabhbhai Patel'),
    R('Social', 'In which city is the Taj Mahal?', 'Agra'),
    R('Science', 'Chemical formula of water?', 'H₂O'),
    R('Science', 'Which planet is closest to the Sun?', 'Mercury'),
    R('Science', 'Hardest natural substance?', 'Diamond'),
    R('Science', 'SI unit of force?', 'Newton'),
    R('Science', 'Powerhouse of the cell?', 'Mitochondria'),
    R('Science', 'Boiling point of water in °C?', '100 °C'),
    R('Science', 'How many chambers does the human heart have?', '4'),
    R('Science', 'Which gas do we breathe in to live?', 'Oxygen'),
    R('Telugu', 'తెలుగు వర్ణమాలలో అచ్చులు ఎన్ని?', '16'),
    R('Telugu', 'భారతదేశ జాతీయ పక్షి ఏది?', 'నెమలి'),
    R('Telugu', 'భారతదేశ జాతీయ పుష్పం ఏది?', 'తామర'),
    R('Telugu', 'తెలంగాణ రాష్ట్ర పక్షి ఏది?', 'పాలపిట్ట'),
    R('Telugu', 'జాతీయ గీతం "జనగణమన" రచయిత ఎవరు?', 'రవీంద్రనాథ్ ఠాగూర్'),
    R('Telugu', 'తెలుగు భాషకు ప్రాచీన భాష హోదా ఏ సంవత్సరంలో వచ్చింది?', '2008'),
    R('Telugu', 'ఒక వారంలో ఎన్ని రోజులు ఉంటాయి?', 'ఏడు (7)'),
    R('Telugu', 'జాతీయ జంతువు ఏది?', 'పులి'),
  ],
  buzzer: [
    P('Which is the largest mammal in the world?', 'Blue whale'),
    P('What is the square root of 144?', '12'),
    P('What is the smallest prime number?', '2'),
    P('What is the chemical symbol of gold?', 'Au'),
    P('Who wrote “Discovery of India”?', 'Jawaharlal Nehru'),
    P('Which is the largest state of India by area?', 'Rajasthan'),
    P('Approximate speed of light in vacuum?', '3 × 10⁸ m/s'),
    P('Which vitamin do we get from sunlight?', 'Vitamin D'),
    P('Who is known as the Missile Man of India?', 'Dr. A. P. J. Abdul Kalam'),
    P('How many sides does a pentagon have?', '5'),
  ],
};
