# Pizza Delivery Dance

A portrait mobile browser game. A dancing pizza slice hauls sacks across a warehouse before the 60-second timer runs out.

## Play

Open `index.html` in a browser. A static server also works:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

Use the on-screen arrows, or the keyboard arrows on desktop. Progress, music, and sound settings are stored in LocalStorage.

## Rules

- Carry one sack at a time from the left pile to the green zone on the right.
- Puddles make the pizza slip. A carried sack drops and must be picked up again.
- A dance hop that enters a puddle clears it. Landing in the puddle causes a slip.
- Clear the sack goal before time runs out to unlock the next of 10 levels.
