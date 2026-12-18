package com.example.data.remote.dto

import com.squareup.moshi.FromJson
import com.squareup.moshi.JsonQualifier
import com.squareup.moshi.JsonReader
import com.squareup.moshi.JsonWriter
import com.squareup.moshi.ToJson

@Retention(AnnotationRetention.RUNTIME)
@JsonQualifier
annotation class FlexibleString

@Retention(AnnotationRetention.RUNTIME)
@JsonQualifier
annotation class FlexibleStringList

@Retention(AnnotationRetention.RUNTIME)
@JsonQualifier
annotation class FlexibleLong

class FlexibleStringAdapter {
    @FromJson
    @FlexibleString
    fun fromJson(reader: JsonReader): String? {
        if (reader.peek() == JsonReader.Token.NULL) {
            reader.nextNull<Unit>()
            return null
        }
        if (reader.peek() == JsonReader.Token.BEGIN_ARRAY) {
            reader.beginArray()
            val list = mutableListOf<String>()
            while (reader.hasNext()) {
                if (reader.peek() == JsonReader.Token.STRING) {
                    list.add(reader.nextString())
                } else {
                    reader.skipValue()
                }
            }
            reader.endArray()
            return list.joinToString(", ")
        }
        if (reader.peek() == JsonReader.Token.NUMBER) {
            return reader.nextLong().toString()
        }
        if (reader.peek() == JsonReader.Token.BOOLEAN) {
            return reader.nextBoolean().toString()
        }
        return reader.nextString()
    }

    @ToJson
    fun toJson(writer: JsonWriter, @FlexibleString value: String?) {
        if (value == null) writer.nullValue() else writer.value(value)
    }
}

class FlexibleStringListAdapter {
    @FromJson
    @FlexibleStringList
    fun fromJson(reader: JsonReader): List<String> {
        if (reader.peek() == JsonReader.Token.NULL) {
            reader.nextNull<Unit>()
            return emptyList()
        }
        if (reader.peek() == JsonReader.Token.BEGIN_ARRAY) {
            val list = mutableListOf<String>()
            reader.beginArray()
            while (reader.hasNext()) {
                if (reader.peek() == JsonReader.Token.STRING) {
                    list.add(reader.nextString())
                } else {
                    reader.skipValue()
                }
            }
            reader.endArray()
            return list
        }
        if (reader.peek() == JsonReader.Token.STRING) {
            return listOf(reader.nextString())
        }
        reader.skipValue()
        return emptyList()
    }

    @ToJson
    fun toJson(writer: JsonWriter, @FlexibleStringList value: List<String>?) {
        if (value == null) {
            writer.nullValue()
        } else {
            writer.beginArray()
            value.forEach { writer.value(it) }
            writer.endArray()
        }
    }
}

class FlexibleLongAdapter {
    @FromJson
    @FlexibleLong
    fun fromJson(reader: JsonReader): Long {
        return when (reader.peek()) {
            JsonReader.Token.NULL -> {
                reader.nextNull<Unit>()
                0L
            }
            JsonReader.Token.NUMBER -> reader.nextLong()
            JsonReader.Token.STRING -> {
                val str = reader.nextString()
                str.toLongOrNull() ?: 0L
            }
            else -> {
                reader.skipValue()
                0L
            }
        }
    }

    @ToJson
    fun toJson(writer: JsonWriter, @FlexibleLong value: Long) {
        writer.value(value)
    }
}
