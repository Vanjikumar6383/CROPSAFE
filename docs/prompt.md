# MASTER PROMPT: Smart Wildlife Intrusion Alert & Crop Protection Coordination System

Act as a senior full-stack developer, UI/UX designer, software architect, and database engineer. Build a complete, professional, responsive web application named:

**WildGuard – Smart Wildlife Intrusion Alert & Crop Protection Coordination System**

## 1. Project Overview

In villages located near forest areas, wild animals such as elephants, wild boars, leopards, and other wildlife frequently enter agricultural fields and damage crops.

Farmers often do not know when or where these animals will enter their agricultural land. This results in crop loss, financial damage, and potential danger to human life.

Build a centralized community-based wildlife alert platform where farmers can report animal sightings and nearby farmers receive immediate alerts.

### Main Objective

Enable farmers to share wildlife sightings and coordinate crop protection through a location-based alert system.

### Core Uniqueness

- Farmers can share wildlife sightings with one another.
- The system automatically identifies farmers within a 10 km radius of a reported sighting.
- Nearby farmers receive real-time alerts.
- Each farmer can view wildlife activity on an interactive map.
- The system displays safety precautions based on the reported animal species.
- Farmers can confirm whether a reported animal is still present.

## 2. Technology Stack

Use the following technologies:

**Frontend**
- React.js or Next.js
- TypeScript
- Tailwind CSS
- Lucide Icons
- Responsive component-based architecture

**Backend**
- Node.js
- Express.js or Next.js API routes
- REST API architecture

**Database**
- PostgreSQL with PostGIS for location-based queries.
- Supabase can be used for authentication, database hosting, and real-time updates.

**Maps and Location**
- Google Maps JavaScript API.
- Google Maps Geocoding API where required.
- Browser Geolocation API.
- PostGIS for accurate geographical distance calculations.

**Notifications**
- In-app real-time notifications.
- Browser push notifications using Web Push or Firebase Cloud Messaging.
- Keep SMS integration optional and configurable.

If an existing project repository is provided, inspect its current structure and retain its working technologies wherever possible. Do not unnecessarily rewrite existing working components.

## 3. Professional UI/UX Design

Create a premium, professional agricultural technology dashboard.

### Color Palette

Use a strict black-and-white theme.

- Primary background: #FFFFFF
- Main text: #111111
- Primary buttons: #000000
- Button text: #FFFFFF
- Secondary background: #F5F5F5
- Card background: #FFFFFF
- Border: #E5E5E5
- Secondary text: #737373
- Error or danger: #DC2626
- Warning: #D97706

Use red and amber only for important danger and warning indicators. Keep the overall application monochromatic.

### Design Guidelines

- Modern and minimal dashboard.
- Professional typography.
- Clean spacing and alignment.
- Consistent button sizes and border radiuses.
- Minimal shadows.
- High-quality icons.
- Clear visual hierarchy.
- Professional data tables and charts.
- Smooth but subtle animations.
- Responsive design for desktop, tablet, and mobile.
- No unnecessary gradients, colorful backgrounds, or decorative elements.

The UI should look like a professional SaaS product, not a basic college project.

## 4. Authentication and User Registration

Every farmer must create an individual account.

### Registration Form

Collect the following information:

1. Full Name
2. Mobile Number
3. Email Address
4. Password
5. Village Name
6. District
7. State
8. Pincode
9. Primary Farm Location
10. Preferred Language

### Location Registration

Use Google Maps API to allow farmers to:

- Detect their current location.
- Search for their village or address.
- Select their farm location using a map marker.
- Adjust the marker manually for better accuracy.
- Save latitude and longitude in the database.

Ask the user for explicit location permission.

A farmer's registered farm location must be used as the default reference point for receiving nearby wildlife alerts.

Support multiple farm locations under one account if practical.

### Authentication Requirements

- Secure login and registration.
- Password hashing.
- Email or mobile verification where configured.
- Forgot password.
- Logout.
- Protected dashboard routes.
- Role-based access control.

Roles:
- Farmer
- Administrator

Only administrators should be able to access administrative features.

## 5. Farmer Dashboard

After successful login, display a professional dashboard.

### Dashboard Components

**A. Overview Cards**

Display:

- Total Wildlife Reports.
- Active Nearby Alerts.
- High-Risk Reports.
- Reports Submitted by Me.
- Number of Farmers in the Community.

**B. Recent Wildlife Activity**

Display the latest animal sighting reports with:

- Animal species.
- Location.
- Date and time.
- Distance from the farmer's registered farm.
- Risk level.
- Report status.

**C. Nearby Alert Map**

Display an interactive Google Map containing:

- Animal sighting locations.
- Wildlife activity zones.
- The farmer's own farm location.
- A 10 km radius around reported sightings.
- Risk-level indicators.

Do not expose individual farmers' private home or farm coordinates to other users.

**D. Quick Actions**

Provide clear actions:

- Report Animal Sighting.
- View Nearby Alerts.
- Open Wildlife Map.
- View Safety Precautions.

## 6. Animal Sighting Reporting Module

Create a simple and easy-to-use reporting form.

When a farmer sees a wild animal, they should be able to submit a report quickly.

### Report Form Fields

1. Animal Type:
   - Elephant
   - Wild Boar
   - Leopard
   - Deer
   - Bear
   - Monkey
   - Other

2. Number of Animals.
3. Sighting Location.
4. Date and Time.
5. Animal Movement Direction, if known.
6. Description.
7. Upload Animal Photograph (optional).

### Location Selection

Provide two methods:

- Automatically detect the farmer's current GPS location.
- Manually select the sighting location on Google Maps.

Display the selected coordinates and map marker before submission.

### After Report Submission

When the farmer clicks Submit Report:

1. Validate the submitted information.
2. Save the report in PostgreSQL.
3. Save the sighting latitude and longitude.
4. Identify all registered farmers whose farm locations are within 10 km.
5. Generate a separate alert for each eligible nearby farmer.
6. Send real-time in-app notifications.
7. Trigger browser push notifications for users who have enabled them.
8. Display the new report on the wildlife activity map.
9. Show a successful submission confirmation.

The reporting farmer should receive confirmation that the report was submitted.

## 7. Automatic 10 KM Wildlife Alert System

This is the most important feature of the entire application.

Implement accurate server-side geospatial calculations.

### Alert Logic

Whenever a farmer submits an animal sighting report:

- Read the sighting's latitude and longitude.
- Retrieve active farmers' registered farm coordinates.
- Calculate the geographical distance between the sighting and each registered farm.
- Identify every eligible farmer within a 10 km radius.
- Create and send an alert to those farmers.

Use PostgreSQL PostGIS and its geography functions.

Example query concept:

`ST_DWithin(farm_location::geography, sighting_location::geography, 10000)`

The distance value `10000` represents 10,000 metres.

Do not depend only on frontend JavaScript calculations for alert distribution.

### Alert Behaviour

If Farmer A reports an elephant near their field:

- Farmer B at 2 km receives an alert.
- Farmer C at 5 km receives an alert.
- Farmer D at 9 km receives an alert.
- Farmer E at 12 km does not receive an alert.

Use the same 10 km rule for all animal species.

Avoid sending duplicate notifications for the same report to the same user.

### Alert Information

Each notification should display:

- Animal species.
- Sighting location.
- Reported time.
- Distance from the recipient's farm.
- Risk level.
- Safety precautions.
- Button to open the alert on the map.

Example notification:

**WILDLIFE ALERT: ELEPHANT SIGHTING**

An elephant has been reported near your agricultural area.

Location: Village / Nearby Area  
Distance from your farm: 3.2 km  
Reported time: 06:30 PM  
Risk level: HIGH

Please follow the recommended safety precautions.

[View Location] [Safety Instructions]

Clearly label new reports as unverified until confirmed. Do not present a reported sighting as a guaranteed or continuously tracked animal location.

## 8. Risk Assessment Module

Calculate a risk level for each farmer based on the distance between their registered farm and the reported animal sighting.

Use this initial rule-based classification:

- 0–2 km: HIGH RISK
- Above 2–5 km: MEDIUM RISK
- Above 5–10 km: LOW RISK / WATCH

The system should also consider:

- Animal species.
- Number of animals reported.
- Recurring sightings in the same area.
- Time since the report was submitted.
- Whether the sighting has been confirmed.

Make the risk rules configurable by the administrator.

Do not claim that the system can predict an animal's future movement unless an actual prediction model is implemented and validated. Clearly distinguish between a reported sighting, a calculated proximity risk, and a prediction.

## 9. Safety Precautions Module

Display safety precautions based on the animal species.

### Elephant Safety Precautions

- Do not approach or attempt to photograph the elephant at close range.
- Stay indoors or move to a safe, protected location.
- Keep children and livestock away from the affected area.
- Do not block the animal's escape route.
- Do not provoke, chase, surround, or attempt to scare the elephant.
- Inform the local Forest Department if the animal is nearby.
- Avoid travelling alone through the affected area.

### Wild Boar Safety Precautions

- Maintain a safe distance.
- Do not approach, corner, or provoke the animal.
- Keep children and livestock away.
- Move to a secure indoor location.
- Avoid walking through affected fields until the area is safe.
- Inform local forest authorities about repeated sightings.

### Leopard Safety Precautions

- Do not approach or attempt to capture the animal.
- Keep children and pets indoors.
- Avoid travelling alone through the affected area.
- Do not surround the animal or block its escape route.
- Inform the local Forest Department immediately.

### General Wildlife Safety

Display these precautions for every animal report:

- Never approach wild animals.
- Never attempt to capture or harm wildlife.
- Avoid spreading unverified information.
- Follow instructions from forest officials.
- Contact the appropriate local authority during an emergency.

Safety instructions must be editable through the admin dashboard.

Show an emergency contact section with contact details configured by the administrator. Do not invent local Forest Department phone numbers.

## 10. Community Wildlife Reports

Create a community page where registered farmers can view and share wildlife sighting reports.

Features:

- View reports submitted by other farmers.
- Filter by animal species.
- Filter by village.
- Filter by date.
- Filter by risk level.
- View report status.
- Confirm an animal is still present.
- Report incorrect or duplicate information.

### Report Status

Use the following statuses:

- Unverified
- Community Confirmed
- Resolved
- False Report
- Expired

Provide simple confirmation buttons:

- Animal Still Present
- Animal No Longer Seen

Do not allow users to change someone else's original report details.

Protect personal information: do not publicly display a reporter's mobile number, email address, or private farm coordinates.

## 11. Wildlife Activity Map

Create a dedicated map page using Google Maps API.

Display:

- Wildlife sighting markers.
- Different animal species with distinguishable markers.
- Risk zones.
- The logged-in farmer's own farm location.
- Nearby reports.
- A 10 km radius around each sighting.

When a user clicks a wildlife marker, open an information panel containing:

- Animal type.
- Sighting time.
- Reported location.
- Number of animals.
- Current report status.
- Risk information.
- Safety precautions.

Provide map filters for species, date, and risk level.

Do not publicly reveal registered farm locations of other farmers.

## 12. Notifications Centre

Create a dedicated notifications page.

Display:

- New wildlife alerts.
- Nearby high-risk reports.
- Community confirmations.
- Resolved reports.
- Important safety announcements.

Features:

- Mark as read.
- Mark all as read.
- Filter unread notifications.
- Open the related wildlife report.
- Enable or disable browser push notifications.

Use real-time updates so alerts appear without requiring a page refresh.

If a push notification fails, retain the notification in the in-app notification centre.

## 13. Administrator Dashboard

Build an independent administrator dashboard.

### Admin Overview

Display:

- Total registered farmers.
- Total wildlife reports.
- Active reports.
- Confirmed reports.
- Reports by animal species.
- High-risk locations.
- Village-wise report statistics.

### Admin Features

- View and manage farmers.
- View all wildlife reports.
- Review suspicious or duplicate reports.
- Update report status.
- Manage safety precautions.
- Configure emergency contact details.
- View wildlife activity on the map.
- View village-wise wildlife activity.
- Configure report expiration rules.
- Manage notification settings.

Only administrators can access these features.

## 14. Database Design

Create a properly structured relational database.

Suggested tables:

**users**
- id
- full_name
- email
- phone
- password_hash or authentication_provider_id
- village
- district
- state
- pincode
- preferred_language
- role
- is_verified
- created_at

**farms**
- id
- user_id
- farm_name
- latitude
- longitude
- location
- is_primary
- created_at

**wildlife_reports**
- id
- reporter_id
- animal_type
- animal_count
- latitude
- longitude
- location
- movement_direction
- description
- image_url
- reported_at
- status
- created_at
- expires_at

**notifications**
- id
- user_id
- report_id
- notification_type
- risk_level
- distance_km
- message
- is_read
- created_at

**report_confirmations**
- id
- report_id
- user_id
- confirmation_type
- created_at

**safety_precautions**
- id
- animal_type
- precaution_title
- precaution_description
- display_order
- is_active

**admin_settings**
- id
- setting_name
- setting_value
- updated_at

Use foreign keys, indexes, constraints, and appropriate database security policies.

Use PostGIS geography columns and spatial indexes for location-based searches.

Never store passwords as plain text.

## 15. Security and Privacy

Implement the following:

- Secure authentication.
- Role-based access control.
- Server-side validation.
- Database row-level security where supported.
- API input validation.
- Rate limiting for sighting submissions.
- File upload validation.
- Secure image storage.
- Protection against unauthorized database access.
- Environment variables for API keys and credentials.

Location collection must require user consent.

Do not expose private registered farm coordinates, phone numbers, or personal information to other farmers.

Use Google Maps API keys through environment configuration. Restrict browser API keys by allowed website origins and enabled APIs. Never commit credentials or unrestricted secret keys into the source repository.

## 16. Application Pages

Create the following pages:

1. Landing Page
2. Farmer Registration
3. Login
4. Forgot Password
5. Farmer Dashboard
6. Report Animal Sighting
7. Nearby Wildlife Alerts
8. Wildlife Activity Map
9. Community Reports
10. Notifications Centre
11. Safety Precautions
12. My Profile
13. My Farm Locations
14. Admin Dashboard
15. Admin Report Management
16. Admin Farmer Management
17. Admin Safety Settings

## 17. Landing Page Design

Create a professional landing page introducing WildGuard.

Sections:

- Hero section explaining the wildlife protection platform.
- Main headline: "Protect Your Crops. Stay Ahead of Wildlife."
- Supporting description about community-based wildlife alerts.
- Call-to-action: Get Started.
- How It Works section.
- Three-step process:
  1. Farmer reports wildlife sighting.
  2. System identifies farmers within 10 km.
  3. Nearby farmers receive instant alerts.
- Core Features section.
- Wildlife Safety section.
- Community Protection section.
- Footer with contact and information links.

Maintain the black-and-white professional visual theme throughout.

## 18. Functional Requirements

Important: This must be a working web application, not a static UI prototype.

Implement actual:

- Registration and login.
- Database integration.
- Farm location registration.
- Google Maps integration.
- Wildlife report submission.
- 10 km geospatial alert distribution.
- Risk calculation.
- Real-time notifications.
- Safety precaution display.
- Community confirmations.
- Admin management.

Do not create buttons that have no functionality.

Do not use hardcoded sample reports as actual application data.

For development and demonstration, you may provide clearly labelled seed data, but real user activity must come from the database.

Provide proper loading states, success messages, empty states, validation errors, and error handling.

## 19. Development Instructions

Follow this implementation sequence:

1. Inspect the existing project repository.
2. Design the application architecture.
3. Create the database schema and migrations.
4. Configure authentication.
5. Build the registration and login modules.
6. Implement Google Maps and farm location registration.
7. Build the farmer dashboard.
8. Implement wildlife reporting.
9. Implement the backend 10 km geospatial alert engine.
10. Integrate real-time and browser push notifications.
11. Build risk assessment and safety precautions.
12. Develop the community reports module.
13. Develop the administrator dashboard.
14. Implement security and privacy policies.
15. Test the complete application.
16. Fix bugs and verify all major workflows.

Create reusable components and maintain a clean folder structure.

Keep frontend components, backend services, database operations, API routes, and utility functions separate.

Do not place the entire application inside one large component or one source file.

## 20. Final Acceptance Criteria

The project is considered complete only when the following scenario works correctly:

**Testing Scenario**

1. Register Farmer A with a farm location.
2. Register Farmer B with a farm location 3 km away.
3. Register Farmer C with a farm location 8 km away.
4. Register Farmer D with a farm location 12 km away.
5. Login as Farmer A.
6. Submit an elephant sighting report.
7. Verify that Farmer B and Farmer C receive wildlife alerts.
8. Verify that Farmer D does not receive the alert.
9. Verify that each eligible farmer sees the correct distance and risk level.
10. Verify that elephant-specific safety precautions are displayed.
11. Confirm the report from another farmer's account.
12. Verify that the report status is updated for the community.
13. Verify that all information is saved correctly in the database.

Also test:

- Invalid GPS permissions.
- Manually selected locations.
- Duplicate reports.
- Expired reports.
- Notification failures.
- Unauthorized admin access.
- Users with multiple farm locations.

**Final Goal:** Deliver a polished, reliable, secure, location-aware wildlife alert and crop protection web application that demonstrates how farmers can cooperate to reduce wildlife-related crop damage and improve community safety.

Prioritize correctness of the 10 km alert system, location privacy, real-time notifications, and professional UI design over unnecessary animations or extra features.