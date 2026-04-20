# Google Sheets Integration Setup

This guide walks you through setting up automatic data sync to Google Sheets when you complete a day in the Calorie Counter app.

## Step 1: Create a Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new blank spreadsheet
3. Add column headers to Sheet1:
   - A: Date
   - B: Calories Intake
   - C: Protein (g)
   - D: Carbs (g)
   - E: Fats (g)
   - F: Calories Burned
   - G: Calories Remaining
   - H: Completed At

4. Copy the Sheet ID from the URL: `https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit`

## Step 2: Create a Google Service Account

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select an existing one)
3. Enable the Google Sheets API:
   - Search for "Google Sheets API" in the search bar
   - Click Enable
4. Create a Service Account:
   - Go to Credentials
   - Click "Create Credentials" → Service Account
   - Fill in the name (e.g., "Calorie Counter")
   - Click Create and Continue
   - Skip optional steps, click Done
5. Create a Key:
   - Click on the created service account
   - Go to the "Keys" tab
   - Click "Add Key" → Create new key
   - Choose JSON format
   - Download the key file

## Step 3: Share Your Sheet with the Service Account

1. Open the JSON key file you downloaded
2. Copy the `client_email` value
3. Open your Google Sheet
4. Click Share
5. Paste the `client_email` and give Editor access

## Step 4: Configure Environment Variables

**On Render:**

1. Go to your Calorie Counter service
2. Environment → Add environment variables:
   - `GOOGLE_SHEETS_ENABLED`: `true`
   - `GOOGLE_SHEETS_ID`: Your Sheet ID from Step 1
   - `GOOGLE_SHEETS_CREDENTIALS`: The entire JSON key file content (as a single string)

**Locally (for testing):**

Create a `.env` file in the Calorie_Counter folder:
```
GOOGLE_SHEETS_ENABLED=true
GOOGLE_SHEETS_ID=YOUR_SHEET_ID
GOOGLE_SHEETS_CREDENTIALS={"type":"service_account","project_id":"..."}
```

## Step 5: Test It

1. Deploy or restart the app
2. Complete a day in the app
3. Check your Google Sheet—a new row should appear

## Troubleshooting

- **Row not appearing?** Check server logs for errors mentioning "Google Sheets"
- **Permission denied?** Make sure the service account email has Editor access to your sheet
- **Invalid credentials?** Verify the JSON is properly formatted and the Sheet ID is correct
