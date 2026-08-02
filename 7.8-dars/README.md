# Auth GraphQL API (NestJS + TypeORM + MySQL)

To'liq, ishga tushirishga tayyor loyiha. `register`, `verifyCode`, `login`,
`refreshToken`, `logout`, `forgotPassword`, `resetPassword` mutatsiyalarini
va himoyalangan `me` so'rovini o'z ichiga oladi. Muhim mutatsiyalar
(login, register, verifyCode va h.k.) rate-limit bilan himoyalangan.

## Ishga tushirish

```bash
# 1. Paketlarni o'rnatish
npm install

# 2. .env faylni sozlash
cp .env.example .env
# .env faylni oching va DB / JWT / MAIL qiymatlarini to'ldiring

# 3. MySQL bazasini yarating (agar mavjud bo'lmasa)
mysql -u root -p -e "CREATE DATABASE auth_app;"

# 4. Ishga tushirish (development, hot-reload bilan)
npm run start:dev
```

Server ishga tushgach GraphQL Playground manzili:
**http://localhost:3000/graphql**

`DB_SYNC=true` bo'lganda TypeORM `users` jadvalini avtomatik yaratadi
(faqat development uchun; production'da migratsiyalardan foydalaning).

## Loyiha strukturasi

```
src/
  main.ts               # kirish nuqtasi
  app.module.ts          # DB, GraphQL, AuthModule ulanadi
  schema.gql              # avtomatik generatsiya qilinadi (birinchi ishga tushishda)
  auth/
    auth.module.ts
    auth.service.ts       # register / login / verifyCode / forgotPassword / resetPassword
    auth.resolver.ts      # GraphQL mutatsiyalar
    entities/user.entity.ts
    dto/                   # input turlari (validatsiya bilan)
    models/                # GraphQL javob (output) turlari
    mail/mail.service.ts   # tasdiqlash/tiklash kodlarini emailga yuborish
    guards/jwt-auth.guard.ts
    strategies/jwt.strategy.ts
```

## Mutatsiya misollari

### 1. Register
```graphql
mutation {
  register(input: {
    fullName: "Ali Valiyev"
    email: "ali@example.com"
    password: "parol123"
  }) {
    success
    message
  }
}
```
Email manziliga 6 xonali tasdiqlash kodi yuboriladi.

### 2. Verify code
```graphql
mutation {
  verifyCode(input: { email: "ali@example.com", code: "123456" }) {
    accessToken
    refreshToken
    user { id fullName email isVerified }
  }
}
```

### 3. Login
```graphql
mutation {
  login(input: { email: "ali@example.com", password: "parol123" }) {
    accessToken
    refreshToken
    user { id fullName email }
  }
}
```

### 3.1 Refresh token
`accessToken` muddati tugaganda, qayta login qilmasdan yangisini olish:
```graphql
mutation {
  refreshToken(input: { refreshToken: "..." }) {
    accessToken
    refreshToken
  }
}
```
Har chaqiruvda eski refresh token bekor bo'lib, yangisi beriladi (rotatsiya).

### 3.2 Me (himoyalangan)
```graphql
query {
  me { id fullName email isVerified }
}
```
Header: `Authorization: Bearer <accessToken>`

### 3.3 Logout (himoyalangan)
```graphql
mutation {
  logout { success message }
}
```
Joriy foydalanuvchining refresh tokeni bekor qilinadi.

### 4. Forgot password
```graphql
mutation {
  forgotPassword(input: { email: "ali@example.com" }) {
    success
    message
  }
}
```

### 5. Reset password
```graphql
mutation {
  resetPassword(input: {
    email: "ali@example.com"
    code: "654321"
    newPassword: "yangiParol456"
  }) {
    success
    message
  }
}
```

### Qo'shimcha: kodni qayta yuborish
```graphql
mutation {
  resendVerificationCode(email: "ali@example.com") {
    success
    message
  }
}
```

## Himoyalangan (protected) resolver yaratish

```ts
import { UseGuards } from '@nestjs/common';
import { Query, Context } from '@nestjs/graphql';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Query(() => User)
me(@Context() ctx) {
  return ctx.req.user;
}
```
So'rovda `Authorization: Bearer <accessToken>` header yuborilishi kerak.

## Muhim eslatmalar

- Tasdiqlash/tiklash kodlari 10 daqiqa amal qiladi (`CODE_TTL_MINUTES`, `auth.service.ts`).
- `forgotPassword` email topilmasa ham doim `success: true` qaytaradi — email enumeration'dan himoya.
- `accessToken` qisqa muddatli (`JWT_EXPIRES_IN`, default 15m), `refreshToken` uzoq muddatli (default 30d) — hujum yuzasini kamaytirish uchun.
- `login`, `register`, `verifyCode`, `forgotPassword` kabi mutatsiyalar rate-limit bilan himoyalangan (`@Throttle`, `app.module.ts`dagi `ThrottlerModule`).
- Parol tiklanganda (`resetPassword`) barcha eski refresh tokenlar avtomatik bekor bo'ladi.
- Production uchun `DB_SYNC=false` qilib, TypeORM migratsiyalaridan foydalaning.
- SMS orqali kod yuborish kerak bo'lsa, faqat `mail/mail.service.ts` ni SMS provayder
  (Eskiz.uz, Play Mobile va h.k.) bilan almashtirish kifoya — interfeys bir xil qoladi.
