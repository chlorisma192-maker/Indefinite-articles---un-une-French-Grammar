import { csvParse, autoType } from "https://cdn.jsdelivr.net/npm/d3-dsv/+esm";

const response = await fetch("./data/example.csv");
const dataset = csvParse(await response.text(), autoType);

/** Loads flashcard progress from local storage if available. */
function loadProgress() {
	const stored = localStorage.getItem("flashcardProgress");
	return stored ? JSON.parse(stored) : {};
}

/** Saves the current progress back to local storage. */
function saveProgress(progress) {
	localStorage.setItem("flashcardProgress", JSON.stringify(progress));
}

// Sorts the flashcards by their due date to prioritise learning.
const progressData = loadProgress();
const cards = dataset;

let currentIndex = 0;

/** Creates a table row for each card, allowing quick navigation. */
function initEntries() {
	// Build table rows
	for (const [index, card] of cards.entries()) {
		const row = document.createElement("tr");
		row.addEventListener("click", () => {
			currentIndex = index;
			renderCard();
		});
		const cellId = document.createElement("td");
		cellId.textContent = index + 1;
		const cellWord = document.createElement("td");
		cellWord.textContent = card.Card_Front_Word;
		const cellAnswer = document.createElement("td");
		cellAnswer.textContent = card.Answer;
		const cellLevel = document.createElement("td");

		row.appendChild(cellId);
		row.appendChild(cellWord);
		row.appendChild(cellAnswer);
		row.appendChild(cellLevel);
		document.getElementById("entries-body").appendChild(row);
	}
}

/** Updates highlighted row each time we render or change data. */
function updateEntries() {
	// Update row highlight
	for (const [index, card] of cards.entries()) {
		const row = document.getElementById("entries-body").children[index];
		row.classList.toggle("row-highlight", index === currentIndex);

		const cellLevel = row.lastElementChild;
		const level = progressData[card.Card_ID]?.level;
		cellLevel.textContent = level ?? "";

		// Remove old level classes
		row.classList.remove("level-again", "level-good", "level-easy");

		// Apply new level class
		if (level === "Again") row.classList.add("level-again");
		else if (level === "Good") row.classList.add("level-good");
		else if (level === "Easy") row.classList.add("level-easy");
	}
}

/**
 * Mapping between abbreviated and full forms of parts of speech.
 * You can use the same technique to transform your data.
 */
const posMapping = {
	n: "noun",
	v: "verb",
	adj: "adjective",
	adv: "adverb",
	// Add more mappings as needed
};

const transitionHalfDuration = parseFloat(getComputedStyle(document.getElementById("card-inner")).transitionDuration) * 1000 / 2;

/** Renders the current card on both front and back. */
function renderCard() {
	// STUDENTS: Start of recommended modifications
	// If there are more columns in the dataset (e.g., synonyms, example sentences),
	// display them here (e.g., document.getElementById("card-synonym").textContent = currentCard.synonym).

	// Reset flashcard to the front side
	document.getElementById("card-inner").dataset.side = "front";

	// Update the front side with the current card's word
	const currentCard = cards[currentIndex];
	document.getElementById("card-front-word").textContent = currentCard.Card_Front_Word;
	document.getElementById("IPA").textContent = currentCard.IPA;
	document.getElementById("card-front-english").textContent = currentCard.English_Meaning;
	document.getElementById("card-front-chinese").textContent = currentCard.Traditional_Chinese_Meaning;
	document.getElementById("card-front-image").src = currentCard.image ?? "";

	// Wait for the back side to become invisible before updating the content on the back side
	setTimeout(() => {
		document.getElementById("card-back-answer").textContent = currentCard.Answer + " ";

		// Set the gender icon based on the answer
		const genderIcon = document.getElementById("card-back-gender-icon");
		if (currentCard.Answer.toLowerCase().trim() === "un") {
			genderIcon.src = "res/un.jpg";
		} else if (currentCard.Answer.toLowerCase().trim() === "une") {
			genderIcon.src = "res/une.jpg";
		} else {
			genderIcon.src = ""; // Clear if neither
		}

		document.getElementById("card-back-word").textContent = currentCard.Card_Front_Word;
		document.getElementById("card-back-ipa").textContent = currentCard.IPA;
		document.getElementById("card-back-english").textContent = currentCard.English_Meaning;
		document.getElementById("card-back-chinese").textContent = currentCard.Traditional_Chinese_Meaning;

		// Highlight keywords in example sentences
		const highlightKeywords = (text) => {
			if (!text) return "";
			let html = text;
			// Sort by length desc to prioritize longer matches (though word boundaries help)
			const keywords = [currentCard.Answer, currentCard.Card_Front_Word]
				.filter(k => k)
				.sort((a, b) => b.length - a.length);
				
			keywords.forEach(keyword => {
				// Escape regex special chars
				const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
				// Match whole words, case insensitive
				const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
				html = html.replace(regex, match => `<span class="highlight-red">${match}</span>`);
			});
			return html;
		};

		document.getElementById("example-sentence-1").innerHTML = highlightKeywords(currentCard.Example_Sentence1);
		document.getElementById("example-english-1").textContent = currentCard.Example_English_Translation1;
		document.getElementById("example-chinese-1").textContent = currentCard.Example_Chinese_Translation1;
		document.getElementById("example-sentence-2").innerHTML = highlightKeywords(currentCard.Example_Sentence2);
		document.getElementById("example-english-2").textContent = currentCard.Example_English_Translation2;
		document.getElementById("example-chinese-2").textContent = currentCard.Example_Chinese_Translation2;
	}, transitionHalfDuration);
	// STUDENTS: End of recommended modifications

	updateEntries();
}

// Toggle the entries list when the hamburger button in the heading is clicked
document.getElementById("toggle-entries").addEventListener("click", () => {
	document.getElementById("entries").hidden = !document.getElementById("entries").hidden;
});

// Flip the card when the card itself is clicked
document.getElementById("card-inner").addEventListener("click", event => {
	// Only flip the card when clicking on the underlying card faces, not any elements inside.
	// This line is unnecessary for other buttons.
	if (!event.target?.classList?.contains("card-face")) return;

	playFlipSound();
	event.currentTarget.dataset.side = event.currentTarget.dataset.side === "front" ? "back" : "front";
});

/** Navigates to the previous card. */
function previousCard() {
	currentIndex = (currentIndex - 1 + cards.length) % cards.length;
}

/** Navigates to the next card. */
function nextCard() {
	currentIndex = (currentIndex + 1) % cards.length;
}

document.getElementById("btn-back").addEventListener("click", () => {
	playSkipSound();
	previousCard();
	renderCard();
});
document.getElementById("btn-skip").addEventListener("click", () => {
	playSkipSound();
	nextCard();
	renderCard();
});

// Sound functionality
let voices = [];
function loadVoices() {
	voices = speechSynthesis.getVoices();
}
loadVoices();
if (speechSynthesis.onvoiceschanged !== undefined) {
	speechSynthesis.onvoiceschanged = loadVoices;
}

document.getElementById("card-front-audio").addEventListener("click", (event) => {
	event.stopPropagation();
	const text = cards[currentIndex].Card_Front_Word;
	if (!text) return;

	speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	
	// Expert logic to find a female French voice
	// Common female French voices: Google français, Amélie, Hortense, Juliette, Marie, etc.
	// Common male French voices: Thomas, Daniel, Nicolas, etc.
	const frenchVoices = voices.filter(v => v.lang.startsWith("fr"));
	const femaleVoice = frenchVoices.find(v => 
		v.name.includes("Google") || 
		v.name.includes("Amélie") || 
		v.name.includes("Hortense") || 
		v.name.includes("Juliette") ||
		v.name.includes("Marie")
	) || frenchVoices.find(v => !v.name.includes("Thomas") && !v.name.includes("Daniel") && !v.name.includes("Nicolas")) || frenchVoices[0];

	if (femaleVoice) {
		utterance.voice = femaleVoice;
	}
	utterance.lang = "fr-FR";
	utterance.rate = 0.8; 

	const ipaElement = document.getElementById("IPA");
	// Calculate duration based on text length. 
	// Reduced both the multiplier and the minimum duration (floor) to support very short words and fast voices.
	const duration = Math.max(0.1, (cards[currentIndex].IPA?.length || 5) * 0.05); 
	ipaElement.style.setProperty("--duration", duration + "s");

	utterance.onstart = () => {
		ipaElement.classList.remove("ipa-reading");
		void ipaElement.offsetWidth; // trigger reflow
		ipaElement.classList.add("ipa-reading");
	};
	utterance.onend = () => ipaElement.classList.remove("ipa-reading");
	utterance.onerror = () => ipaElement.classList.remove("ipa-reading");

	speechSynthesis.speak(utterance);
});

document.getElementById("card-front-slow-audio").addEventListener("click", (event) => {
	event.stopPropagation();
	const text = cards[currentIndex].Card_Front_Word;
	if (!text) return;

	speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	
	const frenchVoices = voices.filter(v => v.lang.startsWith("fr"));
	const femaleVoice = frenchVoices.find(v => 
		v.name.includes("Google") || 
		v.name.includes("Amélie") || 
		v.name.includes("Hortense") || 
		v.name.includes("Juliette") ||
		v.name.includes("Marie")
	) || frenchVoices.find(v => !v.name.includes("Thomas") && !v.name.includes("Daniel") && !v.name.includes("Nicolas")) || frenchVoices[0];

	if (femaleVoice) {
		utterance.voice = femaleVoice;
	}
	utterance.lang = "fr-FR";
	utterance.rate = 0.2; // Slower rate for "turtle" mode

	const ipaElement = document.getElementById("IPA");
	// Slower rate for turtle mode. 
	// Lowered floor to 0.1s to handle short words even in "slow" mode (if rate is ignored).
	const duration = Math.max(0.1, (cards[currentIndex].IPA?.length || 5) * 0.08);
	ipaElement.style.setProperty("--duration", duration + "s");

	utterance.onstart = () => {
		ipaElement.classList.remove("ipa-reading");
		void ipaElement.offsetWidth; // trigger reflow
		ipaElement.classList.add("ipa-reading");
	};
	utterance.onend = () => ipaElement.classList.remove("ipa-reading");
	utterance.onerror = () => ipaElement.classList.remove("ipa-reading");

	speechSynthesis.speak(utterance);
});

document.getElementById("card-back-audio").addEventListener("click", (event) => {
	event.stopPropagation();
	const currentCard = cards[currentIndex];
	const text = `${currentCard.Answer} ${currentCard.Card_Front_Word}`;
	if (!text) return;

	speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	
	const frenchVoices = voices.filter(v => v.lang.startsWith("fr"));
	const femaleVoice = frenchVoices.find(v => 
		v.name.includes("Google") || 
		v.name.includes("Amélie") || 
		v.name.includes("Hortense") || 
		v.name.includes("Juliette") ||
		v.name.includes("Marie")
	) || frenchVoices.find(v => !v.name.includes("Thomas") && !v.name.includes("Daniel") && !v.name.includes("Nicolas")) || frenchVoices[0];

	if (femaleVoice) {
		utterance.voice = femaleVoice;
	}
	utterance.lang = "fr-FR";
	utterance.rate = 0.8;

	const answerEl = document.getElementById("card-back-answer");
	const wordEl = document.getElementById("card-back-word");
	
	// Set inactive colors for gradient
	answerEl.style.setProperty("--inactive-color", "#6f42c1");
	wordEl.style.setProperty("--inactive-color", "#11222d");

	const wordStartIndex = currentCard.Answer.length + 1;
	
	// Calculate durations based on length and rate
	// Multiply by 0.8 to make animation slightly faster than speech, ensuring it completes
	const rateMultiplier = (1 / utterance.rate) * 0.8; 
	const baseCharTime = 0.08; 
	const ansDuration = Math.max(0.2, currentCard.Answer.length * baseCharTime * rateMultiplier);
	const wordDuration = Math.max(0.2, currentCard.Card_Front_Word.length * baseCharTime * rateMultiplier);

	answerEl.style.setProperty("--duration", ansDuration + "s");
	wordEl.style.setProperty("--duration", wordDuration + "s");

	utterance.onboundary = (event) => {
		if (event.name === "word") {
			if (event.charIndex >= wordStartIndex) {
				// Second word (Noun)
				if (!wordEl.classList.contains("ipa-reading")) {
					wordEl.classList.remove("ipa-reading");
					void wordEl.offsetWidth; 
					wordEl.classList.add("ipa-reading");
				}
			} else {
				// First word (Article)
				// Ensure noun is clear if restarting
				wordEl.classList.remove("ipa-reading");
				
				if (!answerEl.classList.contains("ipa-reading")) {
					answerEl.classList.remove("ipa-reading");
					void answerEl.offsetWidth; 
					answerEl.classList.add("ipa-reading");
				}
			}
		}
	};
	utterance.onend = () => {
		answerEl.classList.remove("ipa-reading");
		wordEl.classList.remove("ipa-reading");
	};
	utterance.onerror = () => {
		answerEl.classList.remove("ipa-reading");
		wordEl.classList.remove("ipa-reading");
	};

	speechSynthesis.speak(utterance);
});

document.getElementById("card-back-slow-audio").addEventListener("click", (event) => {
	event.stopPropagation();
	const currentCard = cards[currentIndex];
	const text = `${currentCard.Answer} ${currentCard.Card_Front_Word}`;
	if (!text) return;

	speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	
	const frenchVoices = voices.filter(v => v.lang.startsWith("fr"));
	const femaleVoice = frenchVoices.find(v => 
		v.name.includes("Google") || 
		v.name.includes("Amélie") || 
		v.name.includes("Hortense") || 
		v.name.includes("Juliette") ||
		v.name.includes("Marie")
	) || frenchVoices.find(v => !v.name.includes("Thomas") && !v.name.includes("Daniel") && !v.name.includes("Nicolas")) || frenchVoices[0];

	if (femaleVoice) {
		utterance.voice = femaleVoice;
	}
	utterance.lang = "fr-FR";
	utterance.rate = 0.2; // Slower rate for "turtle" mode

	const answerEl = document.getElementById("card-back-answer");
	const wordEl = document.getElementById("card-back-word");
	
	// Set inactive colors for gradient
	answerEl.style.setProperty("--inactive-color", "#6f42c1");
	wordEl.style.setProperty("--inactive-color", "#11222d");

	const wordStartIndex = currentCard.Answer.length + 1;
	
	// Calculate durations based on length and rate
	// Clamp effective rate to 0.75. This makes the animation faster (closer to normal speed)
	// ensuring it completes even if the voice isn't extremely slow.
	const rateMultiplier = 1 / Math.max(utterance.rate, 0.75);
	const baseCharTime = 0.08; 
	const ansDuration = Math.max(0.2, currentCard.Answer.length * baseCharTime * rateMultiplier);
	const wordDuration = Math.max(0.2, currentCard.Card_Front_Word.length * baseCharTime * rateMultiplier);

	answerEl.style.setProperty("--duration", ansDuration + "s");
	wordEl.style.setProperty("--duration", wordDuration + "s");

	utterance.onboundary = (event) => {
		if (event.name === "word") {
			if (event.charIndex >= wordStartIndex) {
				// Second word (Noun)
				if (!wordEl.classList.contains("ipa-reading")) {
					wordEl.classList.remove("ipa-reading");
					void wordEl.offsetWidth; 
					wordEl.classList.add("ipa-reading");
				}
			} else {
				// First word (Article)
				// Ensure noun is clear if restarting
				wordEl.classList.remove("ipa-reading");
				
				if (!answerEl.classList.contains("ipa-reading")) {
					answerEl.classList.remove("ipa-reading");
					void answerEl.offsetWidth; 
					answerEl.classList.add("ipa-reading");
				}
			}
		}
	};
	utterance.onend = () => {
		answerEl.classList.remove("ipa-reading");
		wordEl.classList.remove("ipa-reading");
	};
	utterance.onerror = () => {
		answerEl.classList.remove("ipa-reading");
		wordEl.classList.remove("ipa-reading");
	};

	speechSynthesis.speak(utterance);
});

function setLevel(level) {
	const currentCard = cards[currentIndex];
	if (!progressData[currentCard.Card_ID]) {
		progressData[currentCard.Card_ID] = {};
	}
	progressData[currentCard.Card_ID].level = level;
	saveProgress(progressData);
	updateEntries();
	nextCard();
	renderCard();
}

document.getElementById("btn-again").addEventListener("click", () => {
	playAgainSound();
	setLevel("Again");
});
document.getElementById("btn-good").addEventListener("click", () => {
	playGoodSound();
	setLevel("Good");
});
document.getElementById("btn-easy").addEventListener("click", () => {
	playSuccessSound();
	setLevel("Easy");
});

function playTTS(text, lang = "fr", rate = 0.8) {
	if (!text) return;

	speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(text);
	
	let selectedVoice = null;
	if (lang === "fr") {
		const frenchVoices = voices.filter(v => v.lang.startsWith("fr"));
		selectedVoice = frenchVoices.find(v => 
			v.name.includes("Google") || 
			v.name.includes("Amélie") || 
			v.name.includes("Hortense") || 
			v.name.includes("Juliette") ||
			v.name.includes("Marie")
		) || frenchVoices.find(v => !v.name.includes("Thomas") && !v.name.includes("Daniel") && !v.name.includes("Nicolas")) || frenchVoices[0];
		utterance.lang = "fr-FR";
	} else if (lang === "en") {
		const englishVoices = voices.filter(v => v.lang.startsWith("en"));
		selectedVoice = englishVoices.find(v => 
			v.name.includes("Google") || 
			v.name.includes("Samantha")
		) || englishVoices[0];
		utterance.lang = "en-US";
	} else if (lang === "zh") {
		// Cantonese voices usually have "HK", "Hong Kong", "Sin-ji" or "Cantonese" in their name or lang
		const cantoneseVoices = voices.filter(v => 
			v.lang.includes("HK") || 
			v.lang.includes("yue") || // ISO code for Cantonese
			v.name.includes("HK") ||
			v.name.includes("Hong Kong") || 
			v.name.includes("Cantonese") ||
			v.name.includes("Sin-ji")
		);
		selectedVoice = cantoneseVoices[0];
		utterance.lang = "zh-HK";
	}

	if (selectedVoice) {
		utterance.voice = selectedVoice;
	}
	utterance.rate = rate;

	speechSynthesis.speak(utterance);
}

document.getElementById("example-sentence-1").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_Sentence1, "fr", 0.6);
});

document.getElementById("example-sentence-2").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_Sentence2, "fr", 0.6);
});

document.getElementById("example-english-1").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_English_Translation1, "en");
});

document.getElementById("example-english-2").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_English_Translation2, "en");
});

document.getElementById("example-chinese-1").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_Chinese_Translation1, "zh");
});

document.getElementById("example-chinese-2").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Example_Chinese_Translation2, "zh");
});

document.getElementById("card-back-english").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].English_Meaning, "en");
});

document.getElementById("card-back-chinese").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Traditional_Chinese_Meaning, "zh");
});

document.getElementById("card-front-english").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].English_Meaning, "en");
});

document.getElementById("card-front-chinese").addEventListener("click", (event) => {
	event.stopPropagation();
	playTTS(cards[currentIndex].Traditional_Chinese_Meaning, "zh");
});

// Initial render
initEntries();
renderCard();

function playSuccessSound() {
	const audio = new Audio("res/easy.mp3");
	audio.play().catch(e => console.error("Audio play failed", e));
}

function playGoodSound() {
	const audio = new Audio("res/good.mp3");
	audio.play().catch(e => console.error("Audio play failed", e));
}

function playAgainSound() {
	const audio = new Audio("res/again.mp3");
	audio.play().catch(e => console.error("Audio play failed", e));
}

function playSkipSound() {
	const audio = new Audio("res/freesound_community-page-flip-47177.mp3");
	audio.volume = 0.4;
	audio.play().catch(e => console.error("Audio play failed", e));
}

function playFlipSound() {
	const audio = new Audio("res/freesound_community-flipcard-91468.mp3");
	audio.play().catch(e => console.error("Audio play failed", e));
}
