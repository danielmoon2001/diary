const API_URL = 'https://sheetdb.io/api/v1/i0myfuy34ap17';

const form = document.getElementById('diary-form');
const authorInput = document.getElementById('author');
const textInput = document.getElementById('entry-text');
const submitBtn = document.getElementById('submit-btn');
const entriesList = document.getElementById('entries-list');

// 1. Fetch and display all past entries
async function loadEntries() {
  try {
    const response = await fetch(API_URL);
    const data = await response.json();

    entriesList.innerHTML = '';

    if (data.length === 0) {
      entriesList.innerHTML = '<p class="status">No entries yet. Write the first one!</p>';
      return;
    }

    // Reverse so the newest entry appears at the top
    data.reverse().forEach((item) => {
      const card = document.createElement('div');
      card.className = 'entry-card';

      const meta = document.createElement('div');
      meta.className = 'entry-meta';
      meta.textContent = `${item.author} • ${item.date}`;

      const body = document.createElement('p');
      body.className = 'entry-body';
      body.textContent = item.entry;

      card.appendChild(meta);
      card.appendChild(body);
      entriesList.appendChild(card);
    });
  } catch (error) {
    console.error('Error loading entries:', error);
    entriesList.innerHTML = '<p class="status">Failed to load entries. Check your API URL.</p>';
  }
}

// 2. Save a new entry to Google Sheets
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const author = authorInput.value;
  const entry = textInput.value.trim();
  if (!entry) return;

  const date = new Date().toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  submitBtn.disabled = true;
  submitBtn.textContent = 'Saving...';

  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: { date, author, entry }
      })
    });

    textInput.value = ''; // Clear the text box
    await loadEntries();  // Refresh the list
  } catch (error) {
    console.error('Error saving entry:', error);
    alert('Could not save entry. Check the console for details.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Post Entry';
  }
});

// Load entries as soon as the page opens
loadEntries();
