# Aarambhathon Project

## Overview
Aarambhathon is a hackathon management platform that provides various features for participants and organizers. The project includes components for displaying themes, managing refreshments, and facilitating user interactions through a responsive and visually appealing interface.

## Features
- **Themes Component**: Displays a grid of hackathon themes with animated cards. Users can view details in a modal and explore problem statements.
- **Refreshments Component**: Lists items available for purchase, allows dynamic quantity adjustments, calculates the total amount based on selected quantities, and generates a QR code for payment to the UPI ID "misterutsav@oksbi."
- **Responsive Design**: The application is designed to be mobile-friendly, ensuring a seamless experience across devices.

## Project Structure
```
aarambhathon-main
├── src
│   ├── components
│   │   ├── Themes.tsx
│   │   └── Refreshments.tsx
│   ├── pages
│   │   └── refreshments.tsx
│   ├── integrations
│   │   └── supabase
│   │       └── client.ts
│   ├── styles
│   │   └── globals.css
│   └── types
│       └── index.ts
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── README.md
```

## Installation
To set up the project locally, follow these steps:

1. Clone the repository:
   ```
   git clone <repository-url>
   cd aarambhathon-main
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Start the development server:
   ```
   npm run dev
   ```

## Usage
- Navigate to the themes page to explore various hackathon themes.
- Visit the refreshments page to view available items, adjust quantities, and make payments via UPI.

## Contributing
Contributions are welcome! Please open an issue or submit a pull request for any enhancements or bug fixes.

## License
This project is licensed under the MIT License. See the LICENSE file for details.