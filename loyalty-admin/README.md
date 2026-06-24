# Loyalty Admin Dashboard (Remix)

This project we will use the Remix, a full stack web framework (React and Backend)

- [Remix Docs](https://remix.run/docs)

## Pre-requisites

1. Node.js: v17
   if you need multiple version of Nodejs for different projects, you could manage it with `nvm`
   more: https://github.com/nvm-sh/nvm#installing-and-updating

2. Postgres
3. Docker (optional)
4. RabbitMQ (optional)

```
docker pull rabbitmq:3-management
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

5. Coding standard

- 5.1. Prettier - Code formatter: https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode
- 5.2. sort-imports: https://marketplace.visualstudio.com/items?itemName=amatiasq.sort-imports`

we will be using these two extensions to standarize our coding convention e.g: singleQuote, trailingComma, semi (defined in .prettierrc)

## Getting Started

To get started, follow these steps:

1. Clone the repository: `git clone https://github.com/antlyis/loyalty-admin.git`
2. Install the dependencies: `npm install`
3. Copy `.env.example` as `.env` and update the relevant values
4. Generate Prisma Client: `npx prisma generate`
5. Start the server: `npm run dev`

## Deployment

First, build your app for production:

```sh
npm run build
# or with yarn
yarn build
```

Then run the app in production mode:

```sh
npm start
# or with yarn
yarn start
```

### Build Process

The build process has been customized to handle issues with Prisma Client and Node.js built-in modules:

1. **Pre-build**: 
   - Generates the Prisma Client
   - Patches the Prisma Client library to handle Node.js built-in modules correctly

2. **Build**:
   - Compiles the Remix application with the patched Prisma Client

This custom process is necessary because Prisma Client uses Node.js built-in modules that need special handling during the build process. The patch script (`patch-prisma.js`) modifies the Prisma Client to use dynamic requires for Node.js built-in modules, which prevents esbuild from trying to bundle them.

If you encounter build issues related to Node.js modules, check that:
1. The Prisma version is compatible (currently using 5.9.1)
2. The patch script is running correctly during pre-build

Now you'll need to pick a host to deploy it to.

1. approve receipt and reject receipt

   - get and save retailerId to receipt entry and receipt
   - reject receipt ( required reason)
   - test the rabbitmq integration and response after success

2. todo for viewing approved receipts

   - query receipts by status
   - query by date and status
   - store name, region and type and channel

3. add setting for table headers
4. add setting for receipt editable fields
5. add setting for receipt type sku or non sku

#########################################################

## Receipt validation flow

1. approve receipt (save all the receipt data to receipt table)
2. reject receipt (save all the receipt data to receipt table)
3. in_review receipt
4. in_review to approved receipt, and reject receipt
5. Rejected to approved receipt
6. Approved to rejected receipt( should not be allowed)
7. Duplicate receipt (should not be allowed)
8. approve receipt without all info (should not be allowed)
9. save validator id who does things

## Brands Management

1. add new brand
2. add new format
3. add format and size
4. view the list of brands
5. view brands details

## Point Shop Management

1. add new item
2. add new category
3.

send from FE
to BE

rqbbit
check receipt
success -
update reward_instance = to be redeemed
create wallet history

# get all list of rewards by that companyid

1. filter by campaing_entry selected reward id

# receipt management

1. add new button (change receipt) (location : below right image container)
2. FE : replace the existing image (receipt) UI
3. save the image path (after upload)
4. set the image key
5. send the image key through the api url (BE)

### User Roles and Permissions (RBAC)

- CompanyUser has a one-to-many relationship with UserRole and UserPermission.

- Role has a one-to-many relationship with UserRole and RolePermission.
- Permission has a one-to-many relationship with RolePermission.
- UserRole joins CompanyUser and Role.
- RolePermission joins Role and Permission.
- Report has a one-to-many relationship with UserPermission.
- UserPermission joins CompanyUser and Report, specifying canView and canEdit fields for permissions.

### Unused voucher retrieval

1. flow
2. put an extra button in the rewards row to edit - done
3. fetch all reward instances that are not PLACEHOLDER - done
4. after clicking open a new page to see the info of reward instances ( used vouchers, remaining vouchers, reserved vouchers) - done
5. Create a button to retrieve, and input for the instances qty , add a confirm popover (https://ant.design/components/popconfirm) - done
6. update the reward instances deletedAt to be current date, active = false, set the status = 'RETRIEVED' and bulk update (prisma.bulkupdate) - done
7. send the list to the frontend UI to view and download as xlxs - done
8. fetch by active false, status RETRIEVED and deletedAt and group by deletedAt time diff - done
9. list out the retrieved batching to download -done
   tings/code/generator'

### Feedback retailer management

1. Add a retailer user => email and password optional if phone number ( bulk create csv headers change) and include the header name in sample csv
2. Retailers list and edit retailer missing columns( store-code, store type, address, city, state, postcode so on...) Updated on column can remove it ==> Done <==
3. Perform basic data validation on the inserted data (no duplicated sales rep code) when edit also check again store code ==> Done <==
4. make a retailer folder for routing and remove unused codes ==> Postponed <==
5. this is formData.get('phoneNumber')?formData.get('phoneNumber'): null, is equal to formData.get('phoneNumber') || null, ==> Done <==
6. await prismaByCompany(companyId).retailer.update({pls change this function to update all fields ==> Done <==
7. const status = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'DEACTIVATED'] && switch (formData.get('status')) {.use Prisma type status ==> Done <==

### feedback retailer management:

1. when create user with app user already exist with that registering number should throw error. now generic error only throwing.
   => 135 if (!duplicateCodes.length) {
   → 136 const appUser = await prismaByCompany(companyId).appUser.create(
   Unique constraint failed on the fields: (phone)

the error message ==> Done <==

2. ⁠email create user doesnot show any success message. ==> Done <==

3. multiple users add is not this header ya if phone number no password, and her no email column ==> Done <==
   => Name,phoneNumber,password,countryCode
   John Doe,6015111111,John123,mys

4. remove console logs ==> Done <==

5. Invalid value for argument status. Expected StatusActive.=>no error in frontend ==> Done <==

6. if change the file, the popup modal does not come up for “Add Multiple Retailer” ==> Done <==

7. remove country code ==> Done <==

### feedback retailer management:

1. remove
   phone number check ==> Done <==

2. allowedStatuses - use prisma enum ==> Done <==

3. multiple create
   empty row is not allowed now ==> Done <==

4. after error the Popup does not show - the display of multiple retailer add ==> Done <==

5. Add retailer user single
   make the password as password input ==> Done <==

6. got two error messages
   the fun is called twice
   import { useLoaderData, useNavigate, useOutletContext } from '@remix-run/react'

const { permissions } = useOutletContext()

# User role permission

=> userRolePermission.js
-> assign user role permission
-> get user role permission

todo
fix the UAT issues

1. check all the operator users have their own role id
2. check all the company have general roles and permissions
3. assign the role to the user
4. assign the permission to the role
5. check special permission for some users like( customer care)

# fraud case detection report

54e93923-3526-420f-8c80-68652bc77398

$2a$10$dvNQ6GiPGaaQXR.WFX.tbe/t0z0bNZZzdndxC.69r8jJbIb./QW.G

1. in customer care add a status column to check user status
2. Able to edit user status to "ACTIVE", "INACTIVE", "DEACTIVATED" and "SUSPENDED"
3. when clicked on "edit", popup put in remarks. change user status and create user activity with this remark in metadata or something
4. if user status is not "ACTIVE", cannot validate receipt

5. create a fraud detection tab, similar to customer care need to fill in user details to show this user. and able to see their fraudcase and the history,
6. and able to change fraudcase status to "ACTIVE", "RESOLVED" or "IN_REVIEW" and add remark to this fraudcase
7. if change to resolve and user status is not "ACTIVE", make another popup to check if admin want to change user status to "ACTIVE" back

601136771899
g@jjd.com

ReceiptModalComponent

- add a new button to change receipt

1. done the table for detection

- add tab to filter by status
- add tab to filter by date
- add tab to filter by user data

- add update status button

2. redirect to history table

3. create permission and assign the userPermissionRedirect to the user
