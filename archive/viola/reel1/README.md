# ريل 1: ليه بتبعد في الصورة؟

- `viola_reel1.mp4`: الفيديو النهائي (29 ثانية، 1080x1920)
- `viola_reel1_cover.jpg`: الغلاف
- `source/`: ملفات المشروع للتعديل

## الكابشن
بترش برفانك فين؟ 👀 لو على الهدوم بس، جرب الرقبة والمعصم على جلد مترطب.
ابعته لصاحبك اللي دايمًا واقف على طرف الصورة 😂

## نص التعليق الصوتي
تخيّل فرح صاحبك... والكل بيلزق في بعض عشان الصورة. وإنت الوحيد اللي بتبعد! عشان مش عارف ريحتك بقت عاملة إزاي.
العيب ممكن ما يكونش في البرفان، ممكن يكون في المكان اللي بترشه فيه.
رشّه على جلد مترطّب، عند الرقبة والمعصم، وما تفركوش.
المرة دي... إنت اللي في نص الصورة.
ڤيولا. عطور متعتّقة، ثباتها تحس بيه على جلدك.

الصوت: ElevenLabs، صوت "Mahmoud - Expressive Egyptian".

## إعادة التصدير
من جوه `source/` (محتاج Node وPlaywright وPython مع numpy وffmpeg):

    npm install
    python3 audio.py
    node render.js all
    ffmpeg -framerate 30 -i f/%04d.jpg -i mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -ac 2 -movflags +faststart -shortest out.mp4
