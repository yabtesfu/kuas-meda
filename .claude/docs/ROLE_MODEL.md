# Role Model

Kuas Meda has three main roles.

## Admin

The admin controls the platform.

Admin responsibilities:
- Manage all fields
- Assign fields to field operators
- Approve or suspend operators
- View all bookings
- Manage all users
- Review reports
- Resolve disputes
- Monitor platform activity

Admin restrictions:
- Admin accounts should not be created from public signup
- Admin role must be manually assigned
- Admin pages must require strict role protection
- Admin should have idle timeout and security checks

## Field Operator

The field operator manages physical football fields assigned by the admin.

Field operator responsibilities:
- View assigned fields
- Update assigned field information
- Add available time slots
- Block unavailable slots
- View bookings for assigned fields
- Approve or cancel bookings for assigned fields
- View reports related to assigned fields

Field operator restrictions:
- Cannot access admin pages
- Cannot manage all users
- Cannot assign fields to themselves
- Cannot change their own role
- Cannot manage fields not assigned to them

## Player

The player is the normal user of the platform.

Player responsibilities:
- Browse fields
- Filter fields by location, size, price, rating, and availability
- Create groups
- Apply to join groups
- Accept or reject applicants for their own groups
- View own bookings
- View own applications
- Rate players
- Report issues

Player restrictions:
- Cannot manage fields
- Cannot approve bookings
- Cannot access operator dashboard
- Cannot access admin dashboard

## Relationship Summary

Admin owns the platform.

Field operator manages assigned fields.

Player uses the platform to find fields, create groups, join matches, rate players, and report issues.